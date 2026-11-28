// Arranque
lastFilter=PREFS.filter;autoOn=PREFS.auto;syncAutoBtn();
openDB().then(refreshHome);loadCV();
setTimeout(()=>checkUpdate(false),1500);
