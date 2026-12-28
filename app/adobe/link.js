// Fisherman export link: hidden in Premiere Pro and After Effects. It only READS two things from them, the open project and the export folder,
// and writes them to one small file on this PC (its place is in where.json). It changes nothing in the project or in the settings.
(function () {
  var req = (window.cep_node && window.cep_node.require) || window.require, fs = req('fs'), path = req('path'), cep = window.__adobe_cep__;
  var app = JSON.parse(cep.getHostEnvironment()).appName === 'AEFT' ? 'ae' : 'ppro', here = path.dirname(decodeURIComponent(location.pathname).replace(/^\/([a-zA-Z]:)/, '$1'));
  var folder = JSON.parse(fs.readFileSync(path.join(here, 'where.json'), 'utf8')).folder, note = path.join(folder, app + '.json'), asked = 0, last = '', wrote = 0;

  var PPRO = '(function(){var p="",f="";try{p=app.project?String(app.project.path||""):""}catch(e){}try{f=String(app.properties.getProperty("MZ.Prefs.Export.Media.Path")||"")}catch(e){}return p+"\\n"+f})()';
  var AE = '(function(){var p="",l=[];try{p=app.project&&app.project.file?app.project.file.fsName:""}catch(e){}try{var q=app.project.renderQueue;for(var i=q.numItems;i>0&&l.length<12;i--){var it=q.item(i);for(var k=1;k<=it.numOutputModules;k++){var f=it.outputModule(k).file;if(f)l.push(f.parent.fsName)}}}catch(e){}return p+"\\n"+l.join("\\n")})()';

  function clean(f) { f = String(f || '').replace(/^\\\\\?\\/, '').replace(/\//g, '\\'); if (!f) return ''; try { if (fs.statSync(f).isDirectory()) return f.replace(/\\+$/, ''); } catch (e) {} return path.dirname(f); } // Premiere keeps a beginning of a path, not always a folder
  function got(r) {
    asked = 0; if (!r || /^EvalScript error/.test(r)) return; var l = String(r).split('\n'), seen = {}, folders = [];
    l.slice(1).map(clean).forEach(function (f) { if (f && f !== '.' && !seen[f.toLowerCase()]) { seen[f.toLowerCase()] = 1; folders.push(f); } });
    var s = JSON.stringify({ v: 1, app: app, project: path.basename(l[0] || '').replace(/\.(prproj|aep|aepx)$/i, ''), folders: folders }), now = Date.now();
    if (s === last && now - wrote < 9000) return; last = s; wrote = now; // the same news is told again only now and then, as a sign of life
    try { fs.writeFileSync(note + '.new', s, 'utf8'); fs.renameSync(note + '.new', note); } catch (e) {}
  }
  function look() { // a busy program may never answer: after 15 seconds it is asked again
    var now = Date.now(); if (asked && now - asked < 15000) return; if (!fs.existsSync(folder)) return; asked = now; cep.evalScript(app === 'ae' ? AE : PPRO, got);
  }
  setInterval(look, 3000); look();
})();
