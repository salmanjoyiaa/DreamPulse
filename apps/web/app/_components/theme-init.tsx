export function ThemeInit() {
  const script = `(function(){try{var t=localStorage.getItem("dreampulse-theme");var el=document.documentElement;if(t==="light"||t==="dark")el.setAttribute("data-theme",t);else el.setAttribute("data-theme","dark");}catch(e){document.documentElement.setAttribute("data-theme","dark");}})();`;

  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}