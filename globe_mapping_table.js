/* Subject mapping, Class-wise View: a table for each class. One row per section, one column per subject, the teacher under the subject.
   Teacher-wise View: one table. One row per teacher and subject, one column per class, the sections under the class.
   Which subjects a section has comes only from the Time table. A section without a time table is never marked red.
   The reading of class and subject names follows ttClass_, ttSubjects_ and exSubject_ on the server (TimeTable.gs, Exams.gs). */
(function () {
  "use strict";
  var ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
  var CLASSES = ["NURSERY", "LKG", "UKG"].concat(ROMAN.slice(1), ["INTER 1ST YEAR", "INTER 2ND YEAR"]), NO_SEC = ["NURSERY", "LKG", "UKG"];
  var SECTIONS = ["ORCHID", "TULIP", "CO", "PEARLS", "RUBY", "MPC", "BIPC", "MEC", "CEC"];
  var ORDER = ["TELUGU", "ENGLISH", "HINDI", "SANSKRIT", "MATHS", "SCIENCE", "EVS", "PHYSICS", "CHEMISTRY", "BIOLOGY", "BOTANY", "ZOOLOGY", "SOCIAL", "CIVICS", "ECONOMICS", "COMMERCE", "COMPUTER"];
  var SMALL = CLASSES.slice(0, 8), CORE = ["MATHS", "SCIENCE", "EVS", "SOCIAL"], LANGUAGE = ["TELUGU", "HINDI", "ENGLISH"];
  var NOT_TAUGHT = /^(-*|.*(GAME|YOGA|KARATE|SKAT|MORAL|ASSEMBLY|PRAYER|LIBRARY|BREAK|LUNCH|STUDY).*|(MASS)?PET)$/;      // no mapping is needed for these
  var SAME = { MATHS: /^(MATHS?|MATHEMATICS)$/, TELUGU: /^TEL(UGU)?$/, HINDI: /^HIN(DI)?$/, ENGLISH: /^ENG(LISH)?$/, SANSKRIT: /^(SANSKRIT|SANS|SKT)$/, SOCIAL: /^(SOCIAL|SOCIALSTUDIES|SOCIALSCIENCE|SST|SS)$/,
    PHYSICS: /^(PHYSICS|PHYSICALSCIENCES?|PHYSCIENCE|PS|PHY)$/, BIOLOGY: /^(BIOLOGY|BIOLOGICALSCIENCES?|BIOSCIENCE|BS|BIO|NATURALSCIENCE|NS)$/, CHEMISTRY: /^CHEM(ISTRY)?$/, SCIENCE: /^(GENERAL)?SCIENCE$/, EVS: /^(EVS|ENVIRONMENTAL(SCIENCE|STUDIES))$/, COMPUTER: /^COMPUTERS?(SCIENCE)?$/ };

  function up(v) { return String(v == null ? "" : v).replace(/^'/, "").replace(/\s+/g, " ").trim().toUpperCase(); }
  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
  function nice(t) { return t === "EVS" ? t : up(t).toLowerCase().replace(/(^|[^a-z])([a-z])/g, function (x, a, b) { return a + b.toUpperCase(); }); }
  function subject(t) { var s = up(t).replace(/[^A-Z0-9]/g, ""); return Object.keys(SAME).find(function (k) { return SAME[k].test(s); }) || up(t).replace(/[^A-Z0-9]+/g, " ").trim(); }
  function subjects(t) { return up(t).split(/[\/,&+]/).map(subject).filter(Boolean); }
  function section(cls, s) {
    s = up(s).replace(/[^A-Z0-9]+/g, " ").trim().replace(/^PEARL$/, "PEARLS");
    return NO_SEC.indexOf(cls) >= 0 ? "" : cls === "VI" ? s.replace(/^RUBY ?0?[12]$/, "RUBY") : s;
  }
  function college(cls) { return /^INTER/.test(cls); }

  // The class and section of a time table row: "06 PEARLS" -> VI|PEARLS, "SR MPC ERS 1" -> INTER 2ND YEAR|MPC, "" when not known.
  function place(wing, name) {
    var s = up(name).replace(/[^A-Z0-9]+/g, " ").trim(), m;
    if (/COLLEGE/.test(up(wing))) {
      var year = /\b(SR|SENIORS?|2ND)\b|\bERS ?\d?\b/.test(s) ? "INTER 2ND YEAR" : /\b(JR|JUNIORS?|1ST)\b/.test(s) ? "INTER 1ST YEAR" : "";
      return year ? year + "|" + (s.match(/\b(MPC|BIPC|MEC|CEC)\b/) || ["MPC"])[0] : "";
    }
    m = s.match(/^(?:CLASS )?(NURSERY|LKG|UKG|VIII|VII|VI|IV|IX|V|X|III|II|I|0?[1-9]|10)(?: ?(?:ST|ND|RD|TH))?(?: (.*))?$/);
    if (!m) return "";
    var cls = /\d/.test(m[1]) ? ROMAN[Number(m[1])] : m[1];
    return cls + "|" + section(cls, m[2]);
  }
  // { "VI|PEARLS": { TELUGU: true, ... } }
  function plan(entries) {
    var out = {};
    (entries || []).forEach(function (o) {
      if (/STUDY/.test(up(o.Wing)) || up(o.SlotType) === "BREAK") return;
      var k = place(o.Wing, o.ClassSection); if (!k) return;
      subjects(o.Subject).forEach(function (s) { if (!NOT_TAUGHT.test(s.replace(/ /g, ""))) (out[k] = out[k] || {})[s] = true; });
    });
    return out;
  }

  // One list of classes, each with its columns and rows. need: the plan, or null when it is not known (then nothing is red).
  function build(maps, need, year) {
    var at = {}, known = need || {};
    var row = function (cls, sec) { var c = at[cls] = at[cls] || {}; return c[sec] = c[sec] || { sec: sec, has: {}, wide: [], need: known[cls + "|" + sec] || null }; };
    Object.keys(known).forEach(function (k) { var p = k.split("|"); row(p[0], p[1]); });
    maps.forEach(function (m) {
      var cls = up(m.ClassName), r = row(cls, section(cls, m.Section)), text = up(m.Subject), id = up(m.EmpID), bad = "";
      if (!(college(cls) ? /COLLEGE/ : /SCHOOL/).test(up(m.Wing))) bad = "Wrong wing"; else if (year && up(m.AcademicYear) !== year) bad = "Year " + (up(m.AcademicYear) || "missing");
      var who = { id: id, name: up(m.TeacherName) || id, bad: bad };
      if (/^ALL (SUBJECTS|CORE)/.test(text)) { who.core = /^ALL CORE/.test(text); if (!r.wide.some(function (w) { return w.id === id && w.core === who.core && w.bad === bad; })) r.wide.push(who); return; }
      subjects(text).forEach(function (s) { var l = r.has[s] = r.has[s] || []; if (!l.some(function (w) { return w.id === id && w.bad === bad; })) l.push(who); });
    });
    return Object.keys(at).sort(function (a, b) { return rank(CLASSES, a) - rank(CLASSES, b) || (a < b ? -1 : 1); }).map(function (cls) {
      var cols = {}, rows = Object.keys(at[cls]).map(function (s) { return at[cls][s]; }).sort(function (a, b) { return rank(SECTIONS, a.sec) - rank(SECTIONS, b.sec) || (a.sec < b.sec ? -1 : 1); });
      rows.forEach(function (r) { Object.keys(r.need || {}).concat(Object.keys(r.has)).forEach(function (s) { cols[s] = true; }); });
      cols = Object.keys(cols).sort(function (a, b) { return rank(ORDER, a) - rank(ORDER, b) || (a < b ? -1 : 1); });
      rows.forEach(function (r) {
        r.cells = cols.map(function (s) {
          var who = r.has[s] || [], good = who.filter(function (w) { return !w.bad; }), needed = !!(r.need && r.need[s]), c = { subject: s, who: who, kind: "no" };
          // In Nursery to V one teacher may have all core subjects, or all subjects. From VI every subject needs its own mapping, as in the Time table.
          if (!good.length && SMALL.indexOf(cls) >= 0 && (needed || !r.need)) {
            var use = function (core) { return r.wide.filter(function (w) { return !w.bad && w.core === core; }); };
            var wide = CORE.indexOf(s) >= 0 ? use(true) : []; if (!wide.length && CORE.concat(LANGUAGE).indexOf(s) >= 0) wide = use(false);
            if (wide.length) { c.who = who.concat(wide); c.kind = "wide"; c.count = wide.length; return c; }
          }
          c.count = good.length;
          if (good.length) c.kind = r.need && !needed ? "extra" : "yes"; else if (needed) c.kind = "missing"; else if (who.length) c.kind = "yes"; else if (need && !r.need) c.kind = "unknown";
          return c;
        });
        r.missing = r.cells.filter(function (c) { return c.kind === "missing"; }).length;
      });
      return { cls: cls, label: cls === "NURSERY" ? "Nursery" : NO_SEC.indexOf(cls) >= 0 ? cls : college(cls) ? nice(cls.replace(" YEAR", "")).replace(/1St/, "1st").replace(/2Nd/, "2nd") : "Class " + cls, cols: cols, rows: rows };
    });
  }
  function rank(list, v) { var i = list.indexOf(v); return i < 0 ? 99 : i; }

  // The search chooses whole rows, so a subject never looks unmapped only because it was not searched for.
  function hit(q, list) { return q && list.some(function (t) { return up(t).indexOf(q) >= 0; }); }

  function html(groups, opt) {
    var q = up(opt.search), out = [], missing = 0, can = opt.canMap;
    groups.forEach(function (g) {
      if (opt.cls && g.cls !== opt.cls) return;
      var rows = g.rows.filter(function (r) {
        return !q || hit(q, [g.label, g.cls + " " + r.sec, g.cls + "-" + r.sec, g.cls + " - " + r.sec]) || r.wide.some(function (w) { return hit(q, [w.name, w.id, w.core ? "ALL CORE" : "ALL SUBJECTS"]); }) ||
          r.cells.some(function (c) { return c.kind !== "no" && c.kind !== "unknown" && hit(q, [c.subject].concat(c.who.map(function (w) { return w.name + " " + w.id; }))); });
      });
      if (!rows.length) return;
      var lone = NO_SEC.indexOf(g.cls) >= 0, n = rows.reduce(function (t, r) { return t + r.missing; }, 0); missing += n;
      out.push('<section class="mt"><h3>' + esc(g.label) + (n ? ' <span class="mt-n">' + n + " not mapped</span>" : "") + '</h3><div class="table-wrap"><table><thead><tr><th>' + (lone ? "Class" : college(g.cls) ? "Group" : "Section") + "</th>" +
        g.cols.map(function (s) { return "<th>" + esc(nice(s)) + "</th>"; }).join("") + (g.cols.length ? "" : "<th>Subjects</th>") + "</tr></thead><tbody>" + rows.map(function (r) {
          var name = lone ? g.label : college(g.cls) ? r.sec.replace("BIPC", "BiPC") : r.sec === "CO" ? "CO" : nice(r.sec) || "-";
          var notes = r.wide.map(function (w) { return "<small>" + (w.core ? "All except languages" : "All subjects") + "<br><b>" + esc(w.name) + "</b>" + (w.bad ? '<i class="mt-tag">' + esc(w.bad) + "</i>" : "") + "</small>"; }).join("");
          var all = g.cols.length ? "" : '<td data-s="Subjects">' + (notes ? "<div>" + notes + "</div>" : "") + "</td>"; if (all) notes = "";
          if (opt.planned && !r.need) notes += "<small>No time table in the portal</small>";
          return '<tr><td><span class="mt-sec">' + esc(name) + "</span>" + notes + "</td>" + r.cells.map(function (c) {
            var lit = q && c.kind !== "no" && c.kind !== "unknown" && hit(q, [c.subject].concat(c.who.map(function (w) { return w.name + " " + w.id; }))), t;
            if (c.kind === "missing" || c.kind === "unknown") {
              var word = c.kind === "missing" ? "Not mapped" : "No teacher";
              t = can ? '<button type="button" class="mt-add" data-c="' + esc(g.cls) + '" data-s="' + esc(r.sec) + '" data-t="' + esc(nice(c.subject)) + '" title="Fill the form above for this subject">' + word + "</button>" : "<span>" + word + "</span>";
            } else t = "";
            if (c.kind === "no") t = '<span aria-label="Not in this section">–</span>';
            t = c.who.map(function (w) { return '<div class="mt-who">' + esc(w.name) + (w.bad ? '<i class="mt-tag">' + esc(w.bad) + "</i>" : "") + "</div>"; }).join("") + t;
            if (c.count > 1) t += '<i class="mt-tag">' + c.count + " teachers</i>";
            if (c.kind === "extra") t += '<i class="mt-tag">Not in time table</i>';
            return '<td class="mt-' + c.kind + (lit ? " mt-lit" : "") + '" data-s="' + esc(nice(c.subject)) + '"><div>' + t + "</div></td>";
          }).join("") + all + "</tr>";
        }).join("") + "</tbody></table></div></section>");
    });
    return { html: out.join("") || '<p class="mt-none">No class mappings found.</p>', missing: missing };
  }

  function word(cls) { return cls === "NURSERY" ? "Nursery" : college(cls) ? nice(cls.replace(" YEAR", "")).replace(/1St/, "1st").replace(/2Nd/, "2nd") : cls; }
  function secWord(s) { return s === "BIPC" ? "BiPC" : /^(CO|MPC|MEC|CEC)$/.test(s) ? s : nice(s); }

  // One entry for each teacher. The totals are of all saved mappings of that teacher, never of the search only.
  function teachers(maps, year) {
    var at = {};
    maps.forEach(function (m) {
      var cls = up(m.ClassName), id = up(m.EmpID), sec = section(cls, m.Section), text = up(m.Subject), bad = "";
      if (!(college(cls) ? /COLLEGE/ : /SCHOOL/).test(up(m.Wing))) bad = "Wrong wing"; else if (year && up(m.AcademicYear) !== year) bad = "Year " + (up(m.AcademicYear) || "missing");
      var t = at[id] = at[id] || { id: id, name: up(m.TeacherName) || id, subs: {}, places: {}, maps: 0, periods: 0 };
      t.maps++; t.periods += Number(m.PeriodsPerWeek || 0); if (cls) t.places[cls + "|" + sec] = true;
      (/^ALL SUBJECTS/.test(text) ? ["*ALL"] : /^ALL CORE/.test(text) ? ["*CORE"] : subjects(text)).forEach(function (s) {
        var row = t.subs[s] = t.subs[s] || {}, list = row[cls] = row[cls] || [];
        if (!list.some(function (x) { return x.sec === sec && x.bad === bad; })) list.push({ sec: sec, bad: bad });
      });
    });
    var wide = ["*ALL", "*CORE"].concat(ORDER);
    return Object.keys(at).sort().map(function (id) {
      var t = at[id];
      t.classes = Object.keys(t.places).length;
      t.rows = Object.keys(t.subs).sort(function (a, b) { return rank(wide, a) - rank(wide, b) || (a < b ? -1 : 1); }).map(function (s) {
        var c = t.subs[s]; Object.keys(c).forEach(function (k) { c[k].sort(function (a, b) { return rank(SECTIONS, a.sec) - rank(SECTIONS, b.sec); }); });
        return { subject: s, label: s === "*ALL" ? "All subjects" : s === "*CORE" ? "All except languages" : nice(s), at: c };
      });
      return t;
    });
  }

  // The search chooses whole teachers and marks what it found.
  function teacherHtml(list, opt) {
    var q = up(opt.search), used = {};
    var here = function (r, cls) { return r.at[cls].some(function (x) { return hit(q, [cls + " " + x.sec, cls + "-" + x.sec, cls + " - " + x.sec]); }); };
    var named = function (r) { return hit(q, [r.label, r.subject === "*CORE" ? "ALL CORE" : ""]); };
    list = list.filter(function (t) {
      return (!opt.id || t.id === up(opt.id)) && (!q || hit(q, [t.name, t.id]) || t.rows.some(function (r) { return named(r) || Object.keys(r.at).some(function (c) { return here(r, c); }); }));
    });
    list.forEach(function (t) { t.rows.forEach(function (r) { Object.keys(r.at).forEach(function (c) { used[c] = true; }); }); });
    if (!list.length) return '<p class="mt-none">No teacher mappings found.</p>';
    var cols = Object.keys(used).sort(function (a, b) { return rank(CLASSES, a) - rank(CLASSES, b) || (a < b ? -1 : 1); }), few = function (n, w) { return n + " " + w + (n === 1 ? "" : w === "class" ? "es" : "s"); };
    return '<div class="mt tw' + (cols.length < 8 ? " tw-few" : "") + '"><div class="table-wrap"><table><thead><tr><th>Teacher</th><th>Subject</th>' + cols.map(function (c) { return "<th>" + esc(word(c)) + "</th>"; }).join("") + "</tr></thead>" +
      list.map(function (t) {
        return "<tbody>" + t.rows.map(function (r, i) {
          return "<tr>" + (i ? "" : '<td class="tw-who" rowspan="' + t.rows.length + '"><span class="mt-sec">' + esc(t.name) + "</span><small>" + esc(t.id) + "</small><small>" + few(t.classes, "class") + ", " + few(t.maps, "mapping") + "<br>" + few(t.periods, "period") + " a week</small></td>") +
            '<td class="tw-sub' + (q && named(r) ? " mt-lit" : "") + '">' + esc(r.label) + "</td>" + cols.map(function (c) {
              var x = r.at[c]; if (!x) return '<td class="tw-no"></td>';
              return '<td class="tw-in' + (q && here(r, c) ? " mt-lit" : "") + '" data-s="' + esc(word(c)) + '"><div>' + x.map(function (p) { return '<span class="tw-s">' + (p.sec ? esc(secWord(p.sec)) : NO_SEC.indexOf(c) >= 0 ? "Yes" : "-") + (p.bad ? '<i class="mt-tag">' + esc(p.bad) + "</i>" : "") + "</span>"; }).join("") + "</div></td>";
            }).join("") + "</tr>";
        }).join("") + "</tbody>";
      }).join("") + "</table></div></div>";
  }

  var css = document.createElement("style");
  css.textContent = ".mt{margin:0 0 18px}.mt h3{font-size:17px;font-weight:600;color:#12304a;margin:0 0 8px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}.mt-n{font-size:13px;font-weight:500;color:#b3372f;background:#fbe9e7;border-radius:20px;padding:2px 10px}" +
    ".mt table{min-width:0!important;table-layout:fixed}.mt thead th,.mt tbody td{padding:9px 8px!important;vertical-align:top}.mt thead th:first-child{width:132px}.mt tbody td:first-child{white-space:normal!important}" +
    ".mt-sec{font-weight:600;font-size:15px;color:#12304a}.mt small{display:block;font-size:12.5px;color:#526270;margin-top:3px;line-height:1.35}.mt small b{font-weight:500!important;color:#142636}" +
    ".mt-who{font-size:13px;line-height:1.3;overflow-wrap:break-word}.mt-who+.mt-who{margin-top:5px;padding-top:5px;border-top:1px solid #e4eaef}.mt-tag{display:table;font-style:normal;font-size:12px;color:#7f5207;background:#fbf1dc;border-radius:6px;padding:1px 6px;margin-top:4px}" +
    ".mt td.mt-missing{background:#fdf1ef!important}.mt-missing .mt-add,.mt-missing span{color:#b3372f;font-weight:500}.mt-unknown .mt-add,.mt-unknown span,.mt-no span{color:#5c6c7a}.mt td.mt-lit{box-shadow:inset 0 0 0 2px #e3b45c}" +
    ".mt-add{font:inherit;font-size:13px;background:none;border:0;padding:0;text-align:left;text-decoration:underline;text-underline-offset:3px;cursor:pointer}.mt-none{text-align:center;padding:20px}#mtSay{font-size:13.5px;color:#526270;margin:0 0 12px}" +
    "@media(max-width:760px){.mt .table-wrap{overflow:visible;background:none;box-shadow:none!important}.mt table,.mt tbody,.mt tr,.mt td{display:block;width:auto}.mt thead{display:none}.mt tr{background:#fff;border:1px solid #d5dde4;border-radius:12px;margin-bottom:10px;overflow:hidden}" +
    ".mt tbody td{display:grid;grid-template-columns:104px 1fr;gap:10px}.mt tbody td:first-child{display:block;background:#e3edf4!important}.mt tbody td:not(:first-child)::before{content:attr(data-s);color:#526270;font-size:13.5px}.mt td.mt-no{display:none}.mt-add{min-height:28px}}" +
    ".tw .mt-sec{font-size:14px;line-height:1.3;display:block}.tw thead th:first-child{width:172px}.tw thead th:nth-child(2){width:94px}.tw thead th,.tw tbody td{padding:9px 6px!important}.tw tbody:not(:last-child) tr:last-child td,.tw tbody:not(:last-child) .tw-who{border-bottom:2px solid #c3d5e2!important}.tw-sub{font-weight:600!important;color:#1f5f8b}" +
    ".tw td.tw-in{background:#edf4f8!important}.tw-s{display:block;font-size:13px;line-height:1.45}.tw-few table{table-layout:auto}.tw-few thead th:first-child{width:260px}.tw-few thead th:nth-child(2){width:170px}" +
    "@media(min-width:1081px){#listTools{flex:none;flex-wrap:nowrap!important}#searchBox,#teacherPick+.gf-btn{flex:none}#teacherPick+.gf-btn{width:260px;min-width:260px!important}}@media(max-width:1080px){.tw .table-wrap{overflow:visible;background:none;box-shadow:none!important}.tw table,.tw tbody,.tw tr,.tw td{display:block;width:auto}.tw thead,.tw td.tw-no{display:none}.tw tr{border:0;border-radius:0;margin:0;background:none}.tw tbody{background:#fff;border:1px solid #d5dde4;border-radius:12px;margin-bottom:12px;overflow:hidden}" +
    ".tw tbody:not(:last-child) tr:last-child td,.tw tbody:not(:last-child) tr .tw-who{border-bottom:1px solid #e4eaef!important}.tw tbody td{padding:7px 12px!important}.tw tbody td.tw-who{background:#e3edf4!important}.tw tbody td.tw-sub{display:block;background:#fff!important;padding-top:11px!important}.tw tbody td.tw-sub::before{content:none!important}.tw tbody td.tw-in{display:grid;grid-template-columns:84px 1fr;gap:10px}.tw tbody td.tw-in::before{content:attr(data-s);color:#526270;font-size:13.5px}.tw-s{display:inline}.tw-s:not(:last-child)::after{content:', '}.tw .mt-tag{display:inline-block;margin:0 0 0 6px}}";
  document.head.appendChild(css);
  window.MappingTable = { plan: plan, build: build, html: html, teachers: teachers, teacherHtml: teacherHtml };
})();
