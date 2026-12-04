import { hydrateRoot } from "react-dom/client";
import { LoginPage, type LoginProps } from "./LoginPage";
const root = document.getElementById("root")!;
// Initial props travel in a data attribute, so the page needs no inline script.
const props = JSON.parse(root.dataset.props!) as LoginProps;
hydrateRoot(root, <LoginPage {...props} />);
