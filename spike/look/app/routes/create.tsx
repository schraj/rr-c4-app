import { Form } from "react-router";
import type { Route } from "./+types/create";
import { nonceContext } from "../context";
import { Frame } from "../frame";
export function loader({ context }: Route.LoaderArgs) { return { nonce: context.get(nonceContext) }; }
export default function Create({ loaderData }: Route.ComponentProps) {
  return (
    <Frame crumb="Create Account">
      <Form method="post" reloadDocument noValidate>
        <fieldset>
          <legend>Create Account</legend>
          <label htmlFor="Email">E-mail:</label>
          <input id="Email" name="Email" type="text" data-required="EmailRequired" />
          <span id="EmailRequired" className="req" title="E-mail is required.">*</span>
          <label htmlFor="Password">Password:</label>
          <input id="Password" name="Password" type="password" data-required="PasswordRequired" />
          <span id="PasswordRequired" className="req" title="Password is required.">*</span>
          <p>Passwords must be at least 7 characters long and contain one non-alphanumeric character.</p>
          <label htmlFor="ConfirmPassword">Confirm Password:</label>
          <input id="ConfirmPassword" name="ConfirmPassword" type="password" data-required="ConfirmPasswordRequired" data-match="Password" data-match-marker="PasswordCompare" />
          <span id="ConfirmPasswordRequired" className="req" title="Confirm Password is required.">*</span>
          <span id="PasswordCompare" className="req">The Password and Confirmation Password must match.</span>
          <div><button type="submit">Create User</button></div>
        </fieldset>
      </Form>
      <script src="/form-checks.js" nonce={loaderData.nonce} suppressHydrationWarning />
    </Frame>
  );
}
