// Browser-only helpers: localStorage save and load, file download, file import.
// Data never leaves the browser.
(function (root) {
  "use strict";

  function key(date) { return "dock:" + date; }

  function save(day) { root.localStorage.setItem(key(day.date), JSON.stringify(day)); }

  // Return the saved day text parsed as an object, or null.
  function load(date) {
    var text = root.localStorage.getItem(key(date));
    if (text === null) return null;
    try { return JSON.parse(text); } catch (e) { return null; }
  }

  // Offer a text file for download through a Blob link.
  function download(name, text, mime) {
    var url = URL.createObjectURL(new Blob([text], { type: mime }));
    var a = root.document.createElement("a");
    a.href = url;
    a.download = name;
    root.document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  // Read a chosen file as text. Return a promise.
  function readFile(file) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(String(r.result)); };
      r.onerror = function () { reject(r.error); };
      r.readAsText(file);
    });
  }

  root.Store = { save: save, load: load, download: download, readFile: readFile };
})(window);
