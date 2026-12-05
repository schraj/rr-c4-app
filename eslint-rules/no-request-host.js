// The project's own ESLint rule for A6: no application code takes a host or an origin from the request.
// It refuses, in application code:
//   - the header names "host" and "x-forwarded-host", in any letter case, wherever they appear as a string;
//   - reading `.hostname` from anything (Express's `req.hostname`; no application code needs a host name);
//   - reading `.host` of a `headers` object (`req.headers.host`) or of a request (`req.host`, Express 5's getter
//     of the Host header), the request being an identifier named `req` or `request` in any letter case;
//   - reading `.host`, `.hostname`, `.origin`, `.protocol`, `.port` or `.href` of `new URL(<x>.url …)`, or of a
//     variable holding one: the origin of `request.url`, which React Router builds from `Host`.
// Paths and query strings of `request.url` stay allowed: they are the request's own, not a host.

const HOST_HEADERS = new Set(["host", "x-forwarded-host"]);
const ORIGIN_PARTS = new Set(["host", "hostname", "origin", "protocol", "port", "href"]);

function isRequestUrlConstruction(node) {
  if (node?.type !== "NewExpression" || node.callee.type !== "Identifier" || node.callee.name !== "URL") return false;
  const first = node.arguments[0];
  return first?.type === "MemberExpression" && !first.computed && first.property.name === "url";
}

const REQUEST_NAMES = /^(req|request)$/i;

/** `x.headers.host`, `x.headers["host"]`, `req.host` or `request.host`: the Host header by a property. */
function isHostOfRequest(object) {
  if (object.type === "MemberExpression" && propertyName(object) === "headers") return true;
  return object.type === "Identifier" && REQUEST_NAMES.test(object.name);
}

function propertyName(member) {
  if (!member.computed && member.property.type === "Identifier") return member.property.name;
  if (member.computed && member.property.type === "Literal") return String(member.property.value);
  return undefined;
}

export default {
  meta: {
    type: "problem",
    docs: { description: "No host or origin may be taken from the request (A6)." },
    messages: {
      header: "The {{name}} header is not read: no link or redirect is built from the request (A6).",
      hostname: "A host name is not taken from the request (A6).",
      origin: "The origin of request.url comes from the Host header; use the configured PUBLIC_BASE_URL (A6).",
    },
    schema: [],
  },
  create(context) {
    const requestUrlVariables = new Set();
    const checkString = (node, value) => {
      if (typeof value === "string" && HOST_HEADERS.has(value.toLowerCase())) {
        context.report({ node, messageId: "header", data: { name: value } });
      }
    };
    return {
      Literal(node) {
        checkString(node, node.value);
      },
      TemplateLiteral(node) {
        if (node.expressions.length === 0) checkString(node, node.quasis[0]?.value.cooked);
      },
      VariableDeclarator(node) {
        if (node.id.type === "Identifier" && isRequestUrlConstruction(node.init)) requestUrlVariables.add(node.id.name);
      },
      MemberExpression(node) {
        const name = propertyName(node);
        if (name === undefined) return;
        if (name === "hostname") {
          context.report({ node, messageId: "hostname" });
          return;
        }
        const object = node.object;
        if (name.toLowerCase() === "host" && isHostOfRequest(object)) {
          context.report({ node, messageId: "header", data: { name } });
          return;
        }
        if (!ORIGIN_PARTS.has(name)) return;
        const fromRequestUrl =
          isRequestUrlConstruction(object) || (object.type === "Identifier" && requestUrlVariables.has(object.name));
        if (fromRequestUrl) context.report({ node, messageId: "origin" });
      },
    };
  },
};
