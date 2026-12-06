# User guide (draft): an applicant's account

True at: commit dd561b5 (`main` when the walkthrough was run; the application's code is unchanged since)

This guide covers only the applicant's account slice that the new application builds: the home page and its menu, creating an account, the signed-in menu, signing out, a sign-in with a wrong password and a sign-in with the right one. It follows the applicant walkthrough of `docs/domain-briefing.md` (section "1. Applicant: create an account, apply, sign out and in"), keeps its step numbers, and records, step by step, whether the new application does the same as legacy or something different, with the entry in `docs/differences.md` that explains the difference. Each step shows the legacy screenshot from the briefing, then the screenshot taken on the new application (`http://localhost:3000`, a browser window 1280 pixels wide). The account used here was `rr-c4-guide-walker-…@example.com`. Steps 2, 3 and 10 onward are not built.

## Steps

1. **Page:** Home, `/`.
   **Do:** Hover over "Welcome: View Login Options" in the header.
   **Expect on the new application:** A menu: "Sign In (Existing Users)", "Create Account (New Applicants)", "In Progress Applications", "View Positions", "Admin Functions". The page itself shows three buttons: "View Positions" (with "View all available positions here." inside it), "Admin Functions" and "Committee Review"; there is no sign-in link on the page itself. The footer reads "CAESDO Recruitments Version: 2.<build date> | Questions or Comments?" and "Developed By The College Of Agricultural And Environmental Science Dean's Office".
   **Same or different:** Different in look only, D-25: the header shows "Recruitments" and the UC Davis line as text, the "Welcome" item has no arrow, the menu items are bordered items that open below it and cover the page, and the three image buttons are text buttons with the same names. The wording, the menu entries and their order are the same.
   **Story:** S-01.04.01, S-01.04.03

   ![Legacy: home page with the visitor menu open](briefing/shots/applicant-01-home.png)
   ![New application: home page with the visitor menu open](user-guide-shots/new-applicant-01-home.png)

2. **View Positions:** not built (README, "State"; `docs/owner-decisions.md`, item 16 and `docs/requirements.html` for what remains).

3. **Position Details:** not built (README, "State"; `docs/owner-decisions.md`, item 16 and `docs/requirements.html` for what remains).

4. **Page:** Create User, `/Login/CreateUser`.
   **Do:** Open `/Login/CreateUser` directly (there is no position page to come from; "Create Account (New Applicants)" in the menu leads to the same page). Fill in E-mail `rr-c4-guide-walker@example.com` (or another address of your own), Password and Confirm Password (at least 8 characters and one symbol; note it), Security Question `rr-c4-guide first school`, Security Answer `riverside`.
   **Expect on the new application:** A "Create Account" form with exactly these five fields, a "Finish" button and, below the form, "Your password must be at least 8 characters long and contain at least 1 'symbol(s)' (non-alphanumeric) such as !@#$%^&*()_+=;/? (anything that is not A-Z or 0-9)." The breadcrumb reads "Home > Create User".
   **Same or different:** Different. D-26: the address is `/Login/CreateUser`, not `/Login/CreateUser.aspx`. D-25: the password rule is in the page's ordinary text colour, not green, and the "Create Account" box title is a heading without legacy's icon panel. The fields, their labels and order, the button and the rule's words are the same.
   **Story:** S-01.01.01, S-01.01.02, S-01.01.03

   ![Legacy: create account form, filled in](briefing/shots/applicant-04-create-account.png)
   ![New application: create account form, filled in](user-guide-shots/new-applicant-04-create-account.png)

5. **Page:** Home, `/`.
   **Do:** Click "Finish".
   **Expect on the new application:** You are on the home page, already signed in: the header reads "Welcome: rr-c4-guide-walker@example.com". No e-mail is sent for a new account (the mail catcher received nothing for the guide's address).
   **Same or different:** Same, as far as the slice goes: on legacy the briefing's applicant came from a position and returns to that position's page with "Apply For This Position"; here there is no position page, so the page opened directly returns to the home page. D-26: the address is `/`, where legacy would show `/Default.aspx`. D-25 for the look.
   **Story:** S-01.01.06 (S-02.03.05, the "Apply For This Position" button, is not built)

   ![Legacy: signed in at once, back on the position](briefing/shots/applicant-05-after-create.png)
   ![New application: signed in at once, on the home page](user-guide-shots/new-applicant-05-after-create.png)

6. **Page:** Home.
   **Do:** Hover over "Welcome: rr-c4-guide-walker@example.com".
   **Expect on the new application:** A menu "Logout", "View Positions", "In Progress Applications".
   **Same or different:** Same entries in the same order; different in look only, D-25 (bordered items under a centred header item; legacy shows the menu on the position page, here on the home page because of step 5).
   **Story:** S-01.04.02

   ![Legacy: menu of a signed-in applicant](briefing/shots/applicant-06-signed-in-menu.png)
   ![New application: menu of a signed-in applicant](user-guide-shots/new-applicant-06-signed-in-menu.png)

7. **Page:** Home, `/`.
   **Do:** Click "Logout" in that menu.
   **Expect on the new application:** The home page, header back to "Welcome: View Login Options". No message.
   **Same or different:** Same; the address is `/` where legacy shows `/Default.aspx` (D-26), and the look is D-25.
   **Story:** S-01.03.01

   ![Legacy: after signing out](briefing/shots/applicant-07-after-sign-out.png)
   ![New application: after signing out](user-guide-shots/new-applicant-07-after-sign-out.png)

8. **Page:** Login, `/login`.
   **Do:** Hover over the menu, click "Sign In (Existing Users)". Enter User Name/Email `rr-c4-guide-walker@example.com` and a wrong password, click "Log In".
   **Expect on the new application:** "You have requested a secure UC Davis Web page.", the link "If you have a Kerberos ID, click here to login.", "OR", and a "Log In" box: "User Name/Email:", "Password:", checkbox "Remember me next time.", button "Log In", links "New User?" and "Forgot Password?". After the wrong password: "Your login attempt was not successful. Please try again." The user name is kept, the password is emptied, "Remember me next time." stays unticked.
   **Same or different:** Different. D-26: the address is `/login`, not `/login.aspx`. D-25: the message is in the ordinary text colour, not red, and the box title is a heading. D-08: legacy has no limit on attempts; the new application refuses repeated failed sign-ins for a while (10 per account and client in 15 minutes) with "Too many attempts. Please try again later." One wrong password, as here, does not reach that limit, so the page is otherwise the same.
   **Story:** S-01.02.01, S-01.02.04, S-01.02.05

   ![Legacy: failed sign-in](briefing/shots/applicant-08-sign-in-wrong-password.png)
   ![New application: failed sign-in](user-guide-shots/new-applicant-08-sign-in-wrong-password.png)

9. **Page:** Login, then Home.
   **Do:** Type the right password (leave "Remember me next time." unticked) and click "Log In".
   **Expect on the new application:** While you type, the message from step 8 stays visible. After "Log In": the home page `/` with "Welcome: rr-c4-guide-walker@example.com". With "Remember me next time." unticked, the sign-in lasts only as long as the browser session (the sign-in cookie has no expiry date).
   **Same or different:** Same; the addresses are `/login` and `/` where legacy shows `/login.aspx` and `/Default.aspx` (D-26), and the look is D-25.
   **Story:** S-01.02.02, S-01.02.03

   ![Legacy: sign-in form with the right password](briefing/shots/applicant-09-sign-in.png)
   ![New application: sign-in form with the right password](user-guide-shots/new-applicant-09-sign-in.png)
   ![Legacy: signed in, on the home page](briefing/shots/applicant-10-after-sign-in.png)
   ![New application: signed in, on the home page](user-guide-shots/new-applicant-10-after-sign-in.png)

10. **Position Application and everything after it (steps 10 to the end of the walkthrough):** not built (README, "State"; `docs/owner-decisions.md`, item 16 and `docs/requirements.html` for what remains).

**A note on the header menu.** Its links ("Sign In (Existing Users)", "Create Account (New Applicants)", "Logout") are postback-style links, as legacy's are (`web/app/components/script-link.tsx`, DR-08). Their address does nothing; the page's script follows them. Without JavaScript, or before the page's script has loaded, they do nothing, as legacy's `javascript:__doPostBack` links do. The pages themselves work without script (A21): open `/login` or `/Login/CreateUser` directly.

## Differences seen

- **D-25** (`approved-change`): the look of the pages: text in place of logos and image buttons, no red or green message colours, headings in place of icon panels, bordered menu items. Seen at every step.
- **D-26** (`approved-change`): addresses without `.aspx` (`/`, `/Login/CreateUser`, `/login`). Seen at steps 4, 5, 7, 8 and 9.
- **D-08** (`approved-change`): repeated failed sign-ins are refused for a while. Applies to step 8; a single wrong password, as in this walkthrough, does not show it.

No difference outside `docs/differences.md` was seen in these steps.
