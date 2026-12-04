// Browser-side form checks that do not depend on React hydration.
// Loaded as a classic, parser-blocking script placed right after each <form>,
// so the submit listener exists as soon as the form can be seen.
// Markup contract:
//   <input data-required="<marker id>">          required, whitespace-only counts as empty
//   <input data-match="<other input id>" data-match-marker="<marker id>">
//                                                  when not empty, must equal the other input
//   marker: <span id="<marker id>" class="req">*</span>, shown by setting data-shown.
(function () {
  "use strict";
  var form = document.currentScript && document.currentScript.previousElementSibling;
  if (!form || form.tagName !== "FORM") return;
  function mark(id, show) {
    var el = document.getElementById(id);
    if (!el) return;
    if (show) el.setAttribute("data-shown", ""); else el.removeAttribute("data-shown");
  }
  form.addEventListener("submit", function (e) {
    var ok = true;
    var shown = {};
    var req = form.querySelectorAll("[data-required]");
    for (var i = 0; i < req.length; i++) {
      var bad = req[i].value.trim() === "";
      var id = req[i].getAttribute("data-required");
      shown[id] = shown[id] || bad;
      if (bad) ok = false;
    }
    var m = form.querySelectorAll("[data-match]");
    for (var j = 0; j < m.length; j++) {
      var other = document.getElementById(m[j].getAttribute("data-match"));
      var mid = m[j].getAttribute("data-match-marker");
      var mismatch = m[j].value !== "" && other && m[j].value !== other.value;
      shown[mid] = shown[mid] || mismatch;
      if (mismatch) ok = false;
    }
    for (var k in shown) mark(k, shown[k]);
    if (!ok) e.preventDefault();
  });
})();
