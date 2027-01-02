/* GLOBE: compares a selfie with the staff photo on this phone. No photo and no number of a face leaves the phone.
   The engine is in the folder face/ of this site (face-api.js, MIT licence); the same one and the same limit as Admin's comparison. */
var GlobeFace = (function () {
  var LIMIT = 0.55, ready = null;
  function load() {
    if (ready) return ready;
    ready = new Promise(function (ok, no) {
      if (window.faceapi) return ok();
      var s = document.createElement("script"); s.src = "face/face-api.js"; s.onload = ok; s.onerror = function () { s.remove(); no(new Error("The face check did not load")); }; document.head.appendChild(s);
    }).then(function () { var n = faceapi.nets; return Promise.all([n.tinyFaceDetector.loadFromUri("face/"), n.faceLandmark68Net.loadFromUri("face/"), n.faceRecognitionNet.loadFromUri("face/")]); });
    ready.catch(function () { ready = null; });
    return ready;
  }
  // image: img or canvas. Gives the numbers of the face, or null without a face.
  function face(image) {
    return load().then(function () { return faceapi.detectSingleFace(image, new faceapi.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.4 })).withFaceLandmarks().withFaceDescriptor(); })
      .then(function (f) { return f ? f.descriptor : null; });
  }
  function picture(src) { return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { no(new Error("The photo did not open")); }; i.src = src; }); }
  return { LIMIT: LIMIT, load: load, face: face, picture: picture, distance: function (a, b) { return faceapi.euclideanDistance(a, b); } };
})();
