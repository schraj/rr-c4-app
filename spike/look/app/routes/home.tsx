import { Form } from "react-router";
import { Frame } from "../frame";
export default function Home() {
  return (
    <Frame crumb="Home">
      <Form method="post" reloadDocument>
        <button type="submit" name="go" value="positions">View Positions</button>
        <p>View all available positions here.</p>
        <button type="submit" name="go" value="admin">Admin Functions</button>{" "}
        <button type="submit" name="go" value="committee">Committee Review</button>
      </Form>
    </Frame>
  );
}
export async function action() { return null; }
