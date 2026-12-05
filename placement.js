(() => {
  const button = document.getElementById("place");
  const applePlacement = window.room110QuickLook(button);
  if (applePlacement) applePlacement("../models/table-8.usdz");
  const android = /Android/i.test(navigator.userAgent);
  window.room110Placement = (night, visible) => {
    const selected = Math.max(1, Math.min(8, Math.round(night)));
    const companion = new URL("../ar.html", location.href);
    companion.searchParams.set("night", String(selected));
    const model = new URL("../models/table-" + selected + ".glb", location.href);
    if (applePlacement) {
      applePlacement("../models/table-" + selected + ".usdz");
    } else if (android && location.protocol === "https:") {
      button.href = "intent://arvr.google.com/scene-viewer/1.0?file=" + encodeURIComponent(model.href) +
        "&mode=ar_preferred&resizable=false#Intent;scheme=https;package=com.google.android.googlequicksearchbox;" +
        "action=android.intent.action.VIEW;S.browser_fallback_url=" + encodeURIComponent(companion.href) + ";end;";
    } else {
      button.href = companion.href;
    }
    button.hidden = !visible;
  };
})();
