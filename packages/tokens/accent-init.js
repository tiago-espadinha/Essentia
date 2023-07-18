// A blocking head script applies the saved palette before styles can paint.
// Public symlinks keep this startup behavior identical in every app.
;(function () {
  function applyAccent(value) {
    // Stored 'blue' is the old name for Cobalt; anything unknown falls back to it.
    document.documentElement.dataset.accent =
      value === 'terracotta' || value === 'violet' ? value : 'cobalt'
  }

  try {
    applyAccent(localStorage.getItem('essentia-accent'))
  } catch {
    applyAccent(null)
  }

  window.addEventListener('storage', function (event) {
    if (event.key !== 'essentia-accent' && event.key !== null) return
    try {
      if (event.storageArea !== localStorage) return
    } catch {
      return
    }
    applyAccent(event.newValue)
    window.dispatchEvent(new Event('essentia-accent-change'))
  })
})()
