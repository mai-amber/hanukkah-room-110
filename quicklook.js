// Quick Look accepts a typed USDZ even when a static host serves models as downloads.
window.room110QuickLook = function (anchor) {
  const appleDevice = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (!appleDevice || !anchor.relList.supports("ar")) return null;

  const type = "model/vnd.usdz+zip";
  let source = "", objectURL = "", pending = null, controller = null, queued = "";
  anchor.rel = "ar";
  anchor.type = type;

  anchor.addEventListener("click", event => {
    if (!pending) return;
    event.preventDefault();
    if (queued === source) return;
    const selection = source;
    queued = selection;
    pending.then(() => {
      if (queued === selection && source === selection) {
        queued = "";
        anchor.click();
      }
    });
  });

  return function selectModel(path) {
    const url = new URL(path, location.href);
    if (url.href === source) return;
    source = url.href;
    queued = "";
    if (controller) controller.abort();
    if (objectURL) URL.revokeObjectURL(objectURL);
    objectURL = "";
    anchor.removeAttribute("download");
    anchor.href = url.href + "#allowsContentScaling=0";
    if (url.protocol === "file:") { pending = null; return; }

    controller = new AbortController();
    const signal = controller.signal;
    const name = url.pathname.split("/").pop();
    pending = (async () => {
      try {
        const response = await fetch(url, { signal });
        if (!response.ok) return;
        if ((response.headers.get("Content-Type") || "").split(";")[0] === type) {
          if (response.body) await response.body.cancel();
          return;
        }
        const contents = await response.blob();
        if (signal.aborted) return;
        objectURL = URL.createObjectURL(new File([contents], name, { type }));
        anchor.download = name;
        anchor.href = objectURL + "#allowsContentScaling=0";
      } catch {
        // The original HTTPS link also lets Safari retry a failed connection.
      } finally {
        if (!signal.aborted) pending = null;
      }
    })();
  };
};
