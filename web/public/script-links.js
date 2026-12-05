// Legacy's postback links and image buttons, with script (DR-08, A21): the ScriptLink component's markup.
// One click listener on the document, in the capture phase, with no inline handler (A10):
//   <a data-script-link="get" data-to="/x">         goes to /x
//   <a data-script-link="post" data-to="/x" data-fields='{"k":"v"}'>   posts the fields to /x
//   <button data-script-link="post" data-to="/x">   posts its form to /x instead of the form's own address
// Without script none of this runs: a link does nothing, and a button posts its form as the form says.
(function () {
  "use strict";
  if (window.scriptLinksInstalled) return;
  window.scriptLinksInstalled = true;

  function post(to, fields) {
    var form = document.createElement("form");
    form.method = "post";
    form.action = to;
    for (var name in fields) {
      if (!Object.prototype.hasOwnProperty.call(fields, name)) continue;
      var input = document.createElement("input");
      input.type = "hidden";
      input.name = name;
      input.value = fields[name];
      form.appendChild(input);
    }
    document.body.appendChild(form);
    form.submit();
  }

  document.addEventListener(
    "click",
    function (event) {
      var target = event.target instanceof Element ? event.target.closest("[data-script-link]") : null;
      if (!target) return;
      var to = target.getAttribute("data-to");
      if (target instanceof HTMLButtonElement) {
        target.setAttribute("formaction", to);
        return;
      }
      event.preventDefault();
      if (target.getAttribute("data-script-link") === "get") window.location.assign(to);
      else post(to, JSON.parse(target.getAttribute("data-fields") || "{}"));
    },
    true,
  );
})();
