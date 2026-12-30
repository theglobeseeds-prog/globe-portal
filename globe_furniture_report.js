/* Furniture report: totals, floor by floor, and every room, on A4 pages with the school heading. Used by globe_furniture.html.
   Drawn with GlobeGloss.Paper; the PDF file is made by MappingReport.pdf (globe_mapping_report.js). */
(function () {
  "use strict";
  var NAVY = "#12304a", MID = "#1f5f8b", GREY = "#526270", GOLD = "#e3b45c", BROWN = "#7f5207", INK = "#142636", W = 1000, H = 1414, END = H - 56;
  var MAIN = ["Bench", "Table", "Chair", "Small chair", "Small table"];
  // The hostels have other things: their tables show these five, and so does the table with all buildings
  var HOSTEL = ["Cot", "Mattress", "Fan", "Table", "Chair"], ALL = ["Bench", "Table", "Chair", "Cot", "Fan"];
  var BUILDINGS = [["SCHOOL", "School building"], ["BOYS", "Boys hostel"], ["GIRLS", "Girls hostel"]];
  var FLOORS = ["Ground floor", "1st floor", "2nd floor", "3rd floor", "4th floor", "5th floor", "6th floor"];
  // One calm colour for each floor; white words are easy to read on all of them. The Chairman's and Principal's rooms are gold with a star.
  var COLOURS = ["#1f5f8b", "#2f7552", "#74508c", "#96543a", "#1f7480", "#8f4763", "#55626e"];
  function light(hex, part) { return "#" + [1, 3, 5].map(function (i) { return ("0" + Math.round(255 - (255 - parseInt(hex.substr(i, 2), 16)) * part).toString(16)).slice(-2); }).join(""); }   // part 0 = white, 1 = the colour
  function special(room) { return /\b(chairman|chairperson|principal|director|correspondent|founder)/i.test(room); }
  function star(c, x, y, r) { c.beginPath(); for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .45 : r; c.lineTo(x + q * Math.cos(a), y + q * Math.sin(a)); } c.closePath(); c.fillStyle = "#a9782a"; c.fill(); }
  function many(k) { return /(ch|sh|s|x)$/i.test(k) ? k + "es" : k + "s"; }
  function count(n, k) { return n + " " + (n === 1 ? k : many(k)).toLowerCase(); }
  function total(items) { return Object.keys(items).reduce(function (n, k) { return n + items[k]; }, 0); }
  function others(items, main) { return Object.keys(items).filter(function (k) { return main.indexOf(k) < 0; }); }
  function building(r) { return BUILDINGS.filter(function (b) { return b[0] === (r.building || "SCHOOL"); })[0] || BUILDINGS[0]; }

  // rooms from the server -> { items: [[name, count]], buildings: [one() with code and name], floors: of all buildings, total, check }
  function build(rooms) {
    var R = one(rooms, null); R.buildings = [];
    BUILDINGS.forEach(function (b) { var list = rooms.filter(function (r) { return building(r) === b; }); if (list.length) { var x = one(list, b); x.code = b[0]; x.name = b[1]; R.buildings.push(x); } });
    R.floors = [].concat.apply([], R.buildings.map(function (b) { return b.floors; })); R.check = [].concat.apply([], R.buildings.map(function (b) { return b.check; }));
    return R;
  }
  function one(rooms, b) {
    var sums = {}, floors = [];
    FLOORS.forEach(function (name, f) {
      // numbered rooms in order, then the corridor and other places; the ground floor stays as it was written
      var list = rooms.filter(function (r) { return r.floor === f; }).map(function (r, i) { return { r: r, i: i, n: Number((/^(?:[a-z]-?)?(\d+)/i.exec(r.room) || [0, 1e6])[1]) }; })
        .sort(function (a, b) { return a.n - b.n || a.i - b.i; }).map(function (x) { return x.r; });
      if (!list.length) return;
      var s = {}; list.forEach(function (r) { Object.keys(r.items).forEach(function (k) { s[k] = (s[k] || 0) + r.items[k]; sums[k] = (sums[k] || 0) + r.items[k]; }); });
      floors.push({ no: f, name: name, building: b ? b[0] : "", rooms: list, sum: s, total: total(s) });
    });
    var order = rooms.some(function (r) { return building(r)[0] === "SCHOOL"; }) ? MAIN.concat(HOSTEL) : HOSTEL, place = function (k) { var i = order.indexOf(k); return i < 0 ? 99 : i; };
    return {
      floors: floors, total: total(sums), places: rooms.length, sums: sums,
      items: Object.keys(sums).sort(function (a, b) { return place(a) - place(b) || sums[b] - sums[a] || (a < b ? -1 : 1); }).map(function (k) { return [k, sums[k]]; }),
      check: [].concat.apply([], floors.map(function (f) { return f.rooms.filter(function (r) { return r.check; }).map(function (r) { return { building: b ? b[1] : "", floor: f.name, r: r }; }); }))
    };
  }

  function draw(R, logo) {
    var several = R.buildings.length > 1, first = R.buildings[0], main = several ? ALL : first && first.code !== "SCHOOL" ? HOSTEL : MAIN, title = first && !several ? "Furniture, " + first.name : "Furniture report", pages = [], p, y, X = [478, 562, 646, 740, 834], TOT = W - 44;
    function page() { p = new GlobeGloss.Paper(W, H); p.head(logo, title, R.asOf, ""); pages.push(p); y = 164; }
    function band(first, h, second, hex) { // heading line of a table
      p.gloss(24, y, W - 48, h, 12, hex || NAVY, true); p.text(first, 42, y + h / 2 + 6, 17, { w: 600, fill: "#fff" }); if (second) p.text(second, 250, y + h / 2 + 6, 15, { fill: "#fff" });
      main.forEach(function (k, i) { var t = many(k).split(" "); if (t.length > 1) { p.text(t[0], X[i], y + h / 2 - 3, 14, { fill: "#fff", align: "right" }); p.text(t[1], X[i], y + h / 2 + 14, 14, { fill: "#fff", align: "right" }); } else p.text(t[0], X[i], y + h / 2 + 6, 15, { fill: "#fff", align: "right" }); });
      p.text("Total", TOT, y + h / 2 + 6, 15, { w: 600, fill: hex ? "#fff" : "#ffe0a0", align: "right" }); y += h + 4;
    }
    function numbers(items, sum, at, o) {
      main.forEach(function (k, i) { p.text(items[k] || "-", X[i], at, 17, { w: items[k] ? 600 : 400, fill: items[k] ? o : "#9aa7b3", align: "right" }); });
      p.text(sum || "-", TOT, at, 18, { w: 600, fill: o === "#fff" ? "#ffe0a0" : NAVY, align: "right" });
    }
    function stripe(i, h, hex, gold) { p.c.fillStyle = gold ? "#fbecc8" : i % 2 ? hex ? light(hex, .1) : "#e7eef4" : "#ffffff"; p.c.fillRect(30, y, W - 60, h); if (hex) { p.c.fillStyle = gold ? GOLD : hex; p.c.fillRect(30, y, 5, h); } }

    // first page: how many of each, then the floors
    page();
    var tiles = [["All items", R.total]].concat(R.items.map(function (x) { return [x[1] === 1 ? x[0] : many(x[0]), x[1]]; })), many4 = R.items.length > 15, cols = many4 ? 5 : 4, th = many4 ? 56 : 76, gap = many4 ? 8 : 12, tw = (W - 48 - gap * (cols - 1)) / cols;   // many kinds: smaller cards, five in a line
    tiles.forEach(function (t, i) {
      if (i && i % cols === 0) y += th + gap; var x = 24 + (i % cols) * (tw + gap);
      if (i) p.card(x, y, tw, th, 14); else p.gloss(x, y, tw, th, 14, GOLD);
      p.text(t[0], x + (many4 ? 14 : 18), y + th / 2 + 7, many4 ? 16 : 17, { fill: i ? GREY : NAVY, w: i ? 500 : 600, max: tw - (many4 ? 74 : 100) }); p.text(t[1], x + tw - (many4 ? 14 : 18), y + th / 2 + (many4 ? 9 : 12), many4 ? 25 : 32, { w: 600, fill: i ? MID : NAVY, align: "right" });
    });
    y += th + 32;
    if (several) table("Building by building", R, R.buildings, "Building", "All buildings"); else floorTable(first || R);
    function floorTable(b) { table("Floor by floor", b, b.floors, "Floor", b.name || "Total"); }
    function table(words, whole, lines, head, last) {
    p.text(words, 30, y + 14, 23, { w: 600, fill: NAVY }); p.text(whole.places + (whole.places === 1 ? " room or place" : " rooms and places"), W - 30, y + 14, 17, { fill: GREY, align: "right" }); y += 32; band(head, 50);
    lines.forEach(function (f, i) {
      var hex = f.code ? NAVY : COLOURS[f.no], places = f.code ? f.places : f.rooms.length, rest = f.code ? [] : others(f.sum, main).map(function (k) { return count(f.sum[k], k); }), half = rest.join(", ").length > 60 ? Math.ceil(rest.length / 2) : 0, more = half ? rest.slice(half).join(", ") : "", h = half ? 66 : 48; rest = (half ? rest.slice(0, half) : rest).join(", ") + (half ? "," : ""); stripe(i, h, hex);
      p.text(f.name, 46, y + (rest ? 22 : 30), 17, { w: 600, fill: hex }); p.text(places + (places === 1 ? " place" : " places"), 250, y + (rest ? 22 : 30), 15, { fill: GREY });
      if (rest) p.text("Also " + rest, 46, y + 40, 14, { fill: GREY, max: half ? 600 : 380 }); if (more) p.text(more, 46, y + 57, 14, { fill: GREY, max: 600 }); numbers(f.sum || f.sums, f.total, y + (half ? 22 : 30), INK); y += h;
    });
    y += 4; p.gloss(24, y, W - 48, 48, 12, MID, true); p.text(last, 42, y + 30, 18, { w: 600, fill: "#fff" }); numbers(whole.sums, whole.total, y + 30, "#fff"); y += 60;
    }
    p.text("Total counts everything, also the items that have no column of their own.", 30, y + 12, 15, { fill: GREY }); y += 34;
    if (R.check.length) {
      if (y + 70 > END) page();
      p.text("To be checked in the rooms", 30, y + 18, 21, { w: 600, fill: BROWN }); p.text(R.check.length, W - 30, y + 18, 21, { w: 600, fill: BROWN, align: "right" }); y += 32;
      R.check.forEach(function (c) { if (y + 36 > END) page(); p.card(24, y, W - 48, 34, 9); p.c.fillStyle = COLOURS[c.r.floor]; p.c.fillRect(30, y + 7, 5, 20); p.text(c.r.room, 46, y + 23, 16, { w: 600, fill: NAVY, max: 180 }); p.text((several ? c.building + ", " : "") + c.floor, 236, y + 23, 15, { fill: GREY }); p.text(c.r.check, several ? 460 : 356, y + 23, 15, { fill: BROWN, max: several ? 486 : 590 }); y += 40; });
    }

    // the rooms, every building from a new page
    R.buildings.forEach(function (b) {
    main = b.code === "SCHOOL" ? MAIN : HOSTEL; if (several) title = "Furniture, " + b.name;
    page(); if (several) { floorTable(b); y += 18; }
    b.floors.forEach(function (f) {
      var tall = function (r) { return others(r.items, main).length || r.note || r.check ? 44 : 31; }, need = 58 + f.rooms.reduce(function (n, r) { return n + tall(r); }, 0) + 44;
      if (y > 170 && y + Math.min(need, 1000) > END) page();
      band(f.name, 46, "", COLOURS[f.no]);
      f.rooms.forEach(function (r, i) {
        var h = tall(r), rest = others(r.items, main).map(function (k) { return count(r.items[k], k); }).join(", "), under = [r.note, rest].filter(Boolean).join(", ");
        if (y + h > END) { page(); band(f.name, 46, "continued", COLOURS[f.no]); }
        var gold = special(r.room); stripe(i, h, COLOURS[f.no], gold); var at = y + (h > 40 ? 20 : 22);
        var wide = p.text(r.room, 46, at, 17, { w: 600, fill: NAVY, max: 310 }); if (gold) star(p.c, 46 + wide + 16, at - 6, 8);
        if (under) p.text(under, 46, y + 38, 14, { fill: GREY, max: 390 }); if (r.check) p.text("To be checked", under ? 400 : 46, under ? at : y + 38, 14, { w: 600, fill: BROWN, align: under ? "right" : "left" });
        numbers(r.items, total(r.items), y + h / 2 + 6, INK); y += h;
      });
      p.c.fillStyle = light(COLOURS[f.no], .24); p.c.fillRect(30, y, W - 60, 34); p.text("Total, " + f.name.replace(/^G/, "g"), 46, y + 23, 16, { w: 600, fill: NAVY }); numbers(f.sum, f.total, y + 23, NAVY); y += 34 + 20;
    });
    });
    if (y + 88 > END) page();
    y += 60; ["Counted by", "Checked by", "Principal"].forEach(function (s, i) { var x = 60 + i * 320; p.c.fillStyle = INK; p.c.fillRect(x, y, 240, 1.2); p.text(s, x + 120, y + 24, 16, { fill: INK, align: "center" }); });
    pages.forEach(function (q, i) { q.foot("Page " + (i + 1) + " of " + pages.length); });
    return pages;
  }

  function excel(R) {
    var wb = XLSX.utils.book_new(), names = R.items.map(function (x) { return x[0]; }), heads = names.map(many);
    var line = function (first, items, last) { return first.concat(names.map(function (k) { return items[k] || 0; }), total(items), last || []); };
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["Building", "Floor", "Places"].concat(heads, "Total")].concat([].concat.apply([], R.buildings.map(function (b) { return b.floors.map(function (f) { return line([b.name, f.name, f.rooms.length], f.sum); }).concat([line([b.name, "Total", b.places], b.sums)]); })), R.buildings.length > 1 ? [line(["All buildings", "Total", R.places], R.sums)] : [])), "Furniture by floor");
    var rows = [["Building", "Floor", "Room"].concat(heads, "Total", "Note", "To be checked")];
    R.floors.forEach(function (f) { f.rooms.forEach(function (r) { rows.push(line([building(r)[1], f.name, r.room], r.items, [r.note, r.check])); }); });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), "Furniture by room");
    return wb;
  }

  window.FurnitureReport = { build: build, pages: function (R) { return GlobeGloss.ready().then(function (logo) { return draw(R, logo); }); }, excel: excel, many: many, total: total, FLOORS: FLOORS, BUILDINGS: BUILDINGS, building: building, MAIN: MAIN, COLOURS: COLOURS, light: light, special: special };
})();
