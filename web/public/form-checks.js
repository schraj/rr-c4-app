// Legacy's browser-side form checks (its validators' script), run before a form is sent (A21, section 9 of the
// system design). A classic script placed right after each form, so it works from the moment the form is drawn,
// before and after hydration; it is not part of React.
//
// The markup it reads:
//   <input data-required="<marker id>">   required; a value of spaces only counts as empty
//   <span id="<marker id>" class="req">*</span>, shown by the attribute data-shown (behaviour.css)
//   <input data-match="<other field id>" data-match-message="<message id>">   legacy's CompareValidator: when this
//       value is not blank after trimming, it must equal the other field's value exactly, as typed; otherwise the
//       message element (class "req", like a marker) is shown
// When a check fails, the markers and messages are shown and the form is not sent, so what was typed stays.
(function () {
  "use strict";
  if (window.formChecksInstalled) return;
  window.formChecksInstalled = true;

  function mark(id, show) {
    var marker = document.getElementById(id);
    if (!marker) return;
    if (show) marker.setAttribute("data-shown", "");
    else marker.removeAttribute("data-shown");
  }

  document.addEventListener(
    "submit",
    function (event) {
      var form = event.target;
      if (!(form instanceof HTMLFormElement)) return;
      var required = form.querySelectorAll("[data-required]");
      if (required.length === 0) return;
      var valid = true;
      for (var i = 0; i < required.length; i++) {
        var empty = required[i].value.trim() === "";
        mark(required[i].getAttribute("data-required"), empty);
        if (empty) valid = false;
      }
      var compared = form.querySelectorAll("[data-match]");
      for (var j = 0; j < compared.length; j++) {
        var other = document.getElementById(compared[j].getAttribute("data-match"));
        var value = compared[j].value;
        var differs = value.trim() !== "" && other !== null && value !== other.value;
        mark(compared[j].getAttribute("data-match-message"), differs);
        if (differs) valid = false;
      }
      if (!valid) event.preventDefault();
    },
    true,
  );
})();
