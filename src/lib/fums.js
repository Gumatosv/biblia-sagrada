let loading = false;
export function trackScripture(token) {
  if (!token) return;
  window.fumsData = window.fumsData || [];
  window.fums = window.fums || function () { window.fumsData.push(arguments); };
  if (!loading) {
    loading = true;
    const script = document.createElement('script');
    script.src = 'https://pkg.api.bible/fumsV3.min.js';
    script.async = true;
    script.onerror = () => { loading = false; script.remove(); };
    document.head.appendChild(script);
  }
  window.fums('trackView', token);
}
