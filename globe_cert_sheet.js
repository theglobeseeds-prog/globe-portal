/* GLOBE: the page a parent fills and signs, for the certificates. A4, Telugu and English. Nothing is stored here.
   GlobeCertSheet.page(s): one page; s = { name, place } or nothing for an empty page. GlobeCertSheet.CSS: its style. No Aadhaar on it. */
var GlobeCertSheet = (function () {
  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
  var CSS = '@page{size:A4;margin:0}.pf{box-sizing:border-box;width:210mm;height:296mm;padding:11mm 15mm 9mm;overflow:hidden;break-after:page;background:#fff;color:#111;font:10.5pt/1.35 "Nirmala UI","Noto Sans Telugu",Gautami,Arial,sans-serif}.pf:last-child{break-after:auto}' +
    '.pf header{display:flex;align-items:center;gap:5mm;padding-bottom:3mm;border-bottom:.5mm solid #12304a}.pf header img{height:17mm}.pf .cl{flex:none;box-sizing:border-box;width:42mm;height:19mm;margin-left:auto;padding:1mm 2mm;border:.3mm solid #111}.pf .cl small{display:block;font-size:8pt;line-height:1.25}.pf .cl span{display:block;font-size:12pt;font-weight:600;line-height:1.3;white-space:nowrap}.pf h1{margin:0;font-size:16pt;line-height:1.2;color:#12304a}.pf h2{margin:.5mm 0 0;font-size:11.5pt;font-weight:600}' +
    '.pf .why{margin:3mm 0 2mm;font-size:9.5pt}.pf table{width:100%;border-collapse:collapse;table-layout:fixed}.pf td{height:15.5mm;padding:1mm 2.5mm;border:.25mm solid #6d7a86;vertical-align:middle}.pf td:first-child{width:8mm;padding:0;text-align:center;font-weight:600}.pf td:nth-child(2){width:67mm}.pf td b{display:block;font-weight:600}.pf td small{display:block;font-size:9pt;color:#333}.pf .v{font-size:12pt;font-weight:600}.pf .t span{display:inline-block;margin-right:5mm;white-space:nowrap}.pf .t span:before{content:"";display:inline-block;width:3.6mm;height:3.6mm;margin-right:1.5mm;border:.3mm solid #111;vertical-align:-.6mm}' +
    '.pf .no{margin:3mm 0 0;padding:2mm 3mm;border:.3mm solid #111;font-size:9.5pt}.pf footer{display:flex;justify-content:space-between;gap:8mm;margin-top:13mm}.pf footer div{flex:1;border-top:.3mm solid #111;padding-top:1mm;font-size:9.5pt}';
  var tick = function (l) { return '<span class="t">' + l.map(function (x) { return "<span>" + x + "</span>"; }).join("") + "</span>"; };
  function page(s) {
    s = s || {};
    var rows = [
      ["విద్యార్థి పూర్తి పేరు", "Student’s full name", s.name],
      ["పుట్టిన తేదీ", "Date of birth, as in the birth certificate"], ["తండ్రి పూర్తి పేరు", "Father’s full name"], ["తల్లి పూర్తి పేరు", "Mother’s full name"], ["సంరక్షకుడి పేరు (ఉంటేనే)", "Guardian’s name, only if there is one"],
      ["జాతీయత / మతం", "Nationality / Religion"], ["కులం, ఉపకులం", "Caste and sub-caste, as in the certificate", "", ["SC", "ST", "BC", "OC"]], ["మాతృభాష", "Mother tongue"], ["ద్వితీయ భాష", "Second language in school", "", ["Telugu", "Hindi", "Sanskrit"]],
      ["పుట్టుమచ్చ / గుర్తు 1 (శరీరంలో ఎక్కడ)", "Identification mark 1: a mole on"], ["పుట్టుమచ్చ / గుర్తు 2 (శరీరంలో ఎక్కడ)", "Identification mark 2: a mole on"]];
    return '<section class="pf"><header><img src="logo_full.webp" alt=""><div><h1>The Globe School &amp; Junior College</h1><h2>సర్టిఫికెట్ వివరాలు &nbsp;|&nbsp; Details for certificates</h2></div><div class="cl"><small>తరగతి, సెక్షన్<br>Class and section</small><span>' + esc(s.place) + '</span></div></header>' +
      '<p class="why">TC, స్టడీ సర్టిఫికెట్‌లో ముద్రించడానికి ఈ వివరాలు కావాలి. పెద్ద ఇంగ్లీష్ అక్షరాలతో నింపి, సంతకం చేసి స్కూల్‌కు పంపండి.<br>We need these details to print the TC and study certificate. Please fill in English CAPITAL letters, sign and send it to the school.</p><table>' +
      rows.map(function (r, i) { return "<tr><td>" + (i + 1) + "</td><td><b>" + r[0] + "</b><small>" + r[1] + '</small></td><td><span class="v">' + esc(r[2]) + "</span>" + (r[3] ? tick(r[3]) : "") + "</td></tr>"; }).join("") +
      '</table><p class="no"><b>ఆధార్ నంబర్ రాయవద్దు.</b> Please do not write the Aadhaar number.</p><footer><div>తేదీ<br>Date</div><div>తల్లి / తండ్రి / సంరక్షకుడి సంతకం<br>Signature of parent or guardian</div></footer></section>';
  }
  return { page: page, CSS: CSS };
})();
