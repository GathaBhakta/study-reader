// What the homescreen knows: recent files and projects. Kept in localStorage beside the
// marks and boards. Every change reads fresh, writes, and returns the new library.
(function () {
  var KEY = 'studyreader.library', MARKS = 'studyreader.v3:', BOARD = 'studyreader.board:proj:', MAX = 60;
  var read = function (k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  function load() {
    var l = read(KEY) || {};
    return { files: l.files || [], projects: l.projects || [], hidden: l.hidden || [] };
  }
  function change(fn) {
    var l = load(); fn(l);
    // the oldest files outside any project fall off the end
    var kept = {}; l.projects.forEach(function (p) { p.ids.forEach(function (id) { kept[id] = 1; }); });
    l.files.sort(function (a, b) { return (b.openedAt || 0) - (a.openedAt || 0); });
    l.files = l.files.filter(function (f, i) { return i < MAX || kept[f.id]; });
    try { localStorage.setItem(KEY, JSON.stringify(l)); }
    catch (e) { console.warn('library not saved: storage is full'); }
    return l;
  }
  var uid = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); };
  var project = function (l, pid) { return l.projects.find(function (p) { return p.id === pid; }); };

  // covers are pictures, so they live in IndexedDB and never crowd out marks and boards
  var dbp;
  function covers(mode, run) {
    dbp = dbp || new Promise(function (ok, no) {
      var r = indexedDB.open('studyreader', 2);
      r.onupgradeneeded = function () { var db = r.result; if (db.objectStoreNames.contains('covers')) db.deleteObjectStore('covers'); db.createObjectStore('covers'); };
      r.onsuccess = function () { ok(r.result); }; r.onerror = function () { no(r.error); };
    });
    return dbp.then(function (db) {
      return new Promise(function (ok, no) {
        var tx = db.transaction('covers', mode), out = run(tx.objectStore('covers'));
        tx.oncomplete = function () { ok(out); }; tx.onerror = function () { no(tx.error); };
      });
    });
  }

  window.SRLib = {
    allCovers: function () {
      var all = {};
      return covers('readonly', function (s) {
        s.openCursor().onsuccess = function (e) { var c = e.target.result; if (c) { all[c.key] = c.value; c.continue(); } };
        return all;
      });
    },
    putCover: function (id, data) { return covers('readwrite', function (s) { s.put(data, id); }); },
    // the small covers first saved inside the library are no longer used
    dropOldCovers: function () { return change(function (l) { l.files.forEach(function (f) { delete f.cover; }); }); },
    load: load,
    // add or refresh a file; fields left undefined keep their old value
    touch: function (file) {
      return change(function (l) {
        var f = l.files.find(function (x) { return x.id === file.id; });
        if (!f) { f = { id: file.id }; l.files.push(f); }
        Object.keys(file).forEach(function (k) { if (file[k] !== undefined && file[k] !== '') f[k] = file[k]; });
        l.hidden = l.hidden.filter(function (id) { return id !== file.id; });
      });
    },
    // drops it from the lists only; the file, its marks and its boards stay
    forget: function (id) {
      return change(function (l) {
        l.files = l.files.filter(function (f) { return f.id !== id; });
        l.projects.forEach(function (p) { p.ids = p.ids.filter(function (x) { return x !== id; }); });
        if (l.hidden.indexOf(id) < 0) l.hidden.push(id);
      });
    },
    // files marked up before the library existed: the name is known, the location is not
    legacy: function (l) {
      var have = {}; l.files.forEach(function (f) { have[f.id] = 1; }); l.hidden.forEach(function (id) { have[id] = 1; });
      var out = [];
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i); if (k.indexOf(MARKS) !== 0) continue;
        var id = k.slice(MARKS.length), d = read(k);
        if (!have[id] && d && d.fileName) out.push({ id: id, name: d.fileName, openedAt: d.at || 0 });
      }
      return out.sort(function (a, b) { return b.openedAt - a.openedAt; });
    },
    // the name shown in the app; the PDF on disk keeps its own
    rename: function (id, name) {
      var d = read(MARKS + id);
      if (d) { d.fileName = name; try { localStorage.setItem(MARKS + id, JSON.stringify(d)); } catch (e) {} }
      return change(function (l) { var f = l.files.find(function (x) { return x.id === id; }); if (f) f.name = name; });
    },
    createProject: function (name) {
      var id = uid();
      return { id: id, lib: change(function (l) { l.projects.unshift({ id: id, name: name, ids: [], at: Date.now() }); }) };
    },
    renameProject: function (pid, name) { return change(function (l) { var p = project(l, pid); if (p && name) p.name = name; }); },
    deleteProject: function (pid) {
      try { localStorage.removeItem(BOARD + pid); } catch (e) {}
      return change(function (l) { l.projects = l.projects.filter(function (p) { return p.id !== pid; }); });
    },
    addToProject: function (pid, id) { return change(function (l) { var p = project(l, pid); if (p && p.ids.indexOf(id) < 0) { p.ids.push(id); p.at = Date.now(); } }); },
    // out of the folder it was moved from (or, from Recent, out of every other one) and into the target
    moveToProject: function (id, from, to) {
      return change(function (l) {
        l.projects.forEach(function (p) { if (p.id !== to && (!from || p.id === from)) p.ids = p.ids.filter(function (x) { return x !== id; }); });
        var t = project(l, to); if (t && t.ids.indexOf(id) < 0) { t.ids.push(id); t.at = Date.now(); }
      });
    },
    removeFromProject: function (pid, id) { return change(function (l) { var p = project(l, pid); if (p) p.ids = p.ids.filter(function (x) { return x !== id; }); }); },
    touchProject: function (pid) { return change(function (l) { var p = project(l, pid); if (p) p.at = Date.now(); }); },
    boardKey: function (pid) { return BOARD + pid; }
  };
})();
