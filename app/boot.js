// Gate the first render on the bundled typefaces so canvas text measurement
// (signature sizing) and the first paint both use the real faces, then start the runtime.
(function () {
  var faces = ["300 14px 'DM Sans'", "400 14px 'DM Sans'", "500 14px 'DM Sans'", "400 14px 'DM Mono'", "500 14px 'DM Mono'",
    "400 14px Lora", "500 14px Lora", "italic 400 14px Lora", "italic 500 14px Lora"];
  var load = document.fonts && document.fonts.load ? Promise.all(faces.map(function (f) { return document.fonts.load(f, 'Aa'); })) : Promise.resolve();
  var timeout = new Promise(function (r) { setTimeout(r, 3000); });
  Promise.race([load, timeout]).catch(function () {}).then(function () {
    var s = document.createElement('script');
    s.src = './support.js';
    document.head.appendChild(s);
  });
})();
