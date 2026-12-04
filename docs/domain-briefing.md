# Domain briefing: the legacy Recruitments application

True at: legacy commit `31ee882` and the running legacy copy at `http://20.115.166.31/` as seen on 2026-12-04 (UTC). Requirements as published in this repository's issues (`req:*` labels; `docs/requirements.html`).

This briefing is for reviewing the rewrite's design without having spent hours in the legacy application. Read it with the legacy application open. Section 1 says who uses the application and what it is about; section 2 walks through it role by role, with a screenshot after each page; section 3 explains the terms the design uses; section 4 lists what the code and screens cannot answer.

The rewrite rebuilds only one slice: **an applicant creating an account, signing in and signing out** (walkthrough 1, steps 1–9 and 26). Everything else is described so the slice can be judged in context, and is recorded as not built.

Sources: the legacy code and database scripts, the in-app help pages, the upstream tracker (`ucdavis/Recruitments`), and the running copy. The evidence behind each statement is in the knowledge base (`schraj/rr-c4-notes`); story ids (`S-…`) lead to the requirement issues.

**How the walkthroughs were checked.** After they were written, a separate agent that had seen neither the legacy code nor the application followed all five from this text alone, on fresh data (suffix `nv1`), on 2026-12-04: 61 steps, none where it got stuck, **9 where it saw something other than the text said** (one wrong statement — a search box that does not exist — two wordings, one screenshot taken out of order, and five places where data of earlier runs shows in lists). All 9 are corrected in this version.

**Walkthrough data.** The walkthroughs start from data created by `docs/briefing/setup-walkthrough-data.mjs` (section 2, "Before you start"), through the legacy pages only, under the name prefix `rr-c4-brief-<suffix>-`. The automated tests never touch these names. The sign-ins used for the screenshots are kept out of the repository, in the run's working area: `/Volumes/Jeremy SSD/arm-workspaces/rr-c4-scratch/briefing/signins.local.md`.

## 1. Who and what

### 1.1 Roles, and how a person comes to hold one

The application serves two kinds of people who sign in in different ways. **Applicants** create their own account (an e-mail address and a password) on the application's own sign-in page. **Staff, committee members, faculty and reviewers** never have an account in the application: they sign in through the campus single sign-on (CAS; in the copy you are using, a fake CAS page), and the application then decides what they may do from two places — the campus permission system (CATBERT) for staff roles, and each position's committee list for reviewers. **Referees** never sign in at all: they hold a link.

| Role | How a person comes to hold it | What they do | Seen in walkthrough |
|---|---|---|---|
| Visitor | Anyone who has not signed in. | Reads the open positions; can start creating an account. | A, steps 1–3 |
| Applicant | Creates an account on "Create Account" and is signed in at once. Nobody approves it. | Applies for positions: fills an application step by step, names referees, uploads documents, and finalizes it. | A |
| Referee | Named by an applicant on the application's References step; receives an e-mail with a link when staff ask for letters. | Uploads one reference letter (PDF) through the link. No account. | B |
| Department User (CATBERT role `User`) | Given the role for this application in CATBERT by whoever administers campus permissions. | Creates positions; manages committees; works on applications. Which positions they may see is not consistent across pages (question Q-19). | C |
| Recruitment Manager (CATBERT role `RecruitmentManager`) | As above; CATBERT also lists the departments (units) they work for. | As Department User, with lists limited to their departments. | C |
| Admin (CATBERT role `Admin`) | As above. | Everything, for all departments; in particular **accepts** pending positions, which is what makes them public. | D |
| Committee member / chair | Listed on a position's committee by staff (Committee Management page), from the department's pool of members. No CATBERT role needed. | Reads every application of that position, including unfinished ones. | E |
| Faculty member | Listed on a position as faculty. | Reads the position's applications once staff switch on "Allow Faculty Review". | E |
| Reviewer | Listed on a position as reviewer. | Like faculty, but cannot see the reference letters. | E |
| System | — | Sends e-mails (submission confirmation, reference requests, password reset); a database job sends application reminders. | — |

The copy you are using has these seeded users (roles as observed on its pages on 2026-12-04):

| User | Role | Departments / where listed |
|---|---|---|
| `lee.applicant@example.com` | Applicant (password `Passw0rd!`, test fixture) | — |
| `admin01` | Admin | all |
| `rmchem` | Recruitment Manager | Chemistry |
| `rmplant` | Recruitment Manager | Plant Sciences, Animal Science |
| `staff01` | Department User | Dean's Office (sees every position) |
| `chair01`, `comm01` | no staff role; committee members | Chemistry member pool |
| `fac01` | no staff role; faculty member | Chemistry member pool |

No seeded user is a reviewer, and none can be made committee *chair* from the pages.

### 1.2 The main things and how they relate

```mermaid
erDiagram
    ACCOUNT ||--|| PROFILE : "has (one in practice)"
    PROFILE ||--o{ APPLICATION : "makes"
    POSITION ||--o{ APPLICATION : "receives"
    APPLICATION ||--o{ REFERENCE : "names"
    APPLICATION ||--o{ FILE : "carries (CV, cover letter, ...)"
    REFERENCE |o--o| FILE : "letter"
    POSITION }o--|{ DEPARTMENT : "belongs to"
    DEPARTMENT ||--o{ DEPARTMENT_MEMBER : "pool of reviewers"
    POSITION ||--o{ COMMITTEE_ENTRY : "has"
    DEPARTMENT_MEMBER ||--o{ COMMITTEE_ENTRY : "serves as"
    POSITION }o--o| TEMPLATE : "reference e-mail text"
```

- **Account.** An applicant's sign-in: e-mail, password (stored hashed), a security question and answer (used by password reset). Created only by the applicant. This is the only thing the slice being rebuilt touches, together with signing in and out.
- **Profile.** The applicant's name, address and phone, created blank with the account and filled on the first application's "Contact Information" step. An account has one profile in practice, shared by all its applications.
- **Position.** A job opening: title, departments, deadline, contact, which documents and how many references it asks for. Created by staff, made public by an Admin.
- **Department.** A campus unit (from CATBERT). A position belongs to one or more; staff other than Admins see only positions of their own departments.
- **Application.** One applicant's application to one position. Holds the answers to each step and the uploaded documents; is either in progress or submitted (section 1.4).
- **Reference.** A referee named on an application (name, title, e-mail, address). Becomes a letter request when staff send the reference e-mails; holds the uploaded letter.
- **File.** An uploaded document (PDF and others), attached to an application, a reference, or a position (description, search plan, final report).
- **Department member and committee entry.** Each department keeps a pool of people (campus login IDs) who may review; staff put some of them on a position's committee as committee member, faculty or reviewer.
- **Template.** The text of the reference-request e-mail for a position, with fields such as the applicant's name and the upload link filled in when sent.

### 1.3 The life of a position

```mermaid
stateDiagram-v2
    [*] --> Pending : staff create it
    Pending --> Open : an Admin clicks "Accept Position"
    Open --> NotAccepting : staff untick "Allow Applications"
    NotAccepting --> Open : staff tick it again
    Open --> Closed : staff tick "Closed", or close it with a final report
    NotAccepting --> Closed
    Closed --> Open : staff untick "Closed"
    Pending --> ClosedUnaccepted : "Closed" ticked before acceptance
```

- **Pending.** Just created; seen only on the Admins' "View Pending Positions" list. Not public.
- **Open (accepting applications).** Accepted by an Admin. Listed on the public "View Positions" page and its RSS feed; applicants can apply; it appears in staff and committee drop-downs.
- **Not accepting.** Accepted but with "Allow Applications" off: hidden from the public list; its public page sends visitors to an error page.
- **Closed.** On the staff "View Closed Positions" list only.
- **Closed before acceptance.** On no list at all; reachable only by its address.
Nothing deletes a position; there is no "un-accept".

### 1.4 The life of an application

```mermaid
stateDiagram-v2
    [*] --> InProgress : applicant clicks "Apply" on an open position
    InProgress --> InProgress : applicant saves steps, uploads files
    InProgress --> Submitted : "Finalize" with every required step complete
    Submitted --> [*]
```

- **In progress.** Created when the applicant starts it; listed on their "In Progress Applications" page; every step can be changed. Committee members can already read it.
- **Submitted.** After "Finalize" succeeds (every required step complete); the applicant gets a confirmation e-mail and can no longer open it. It never goes back, and applicants cannot withdraw or delete it.
- **What staff add.** On the Applications List, staff tick per application "Interview", "Get References" and "No Consideration". These are marks, not states: they do not change what the applicant sees. "Get References" decides which referees get a letter request when staff click "Email References".
- **A reference** goes from *named* (by the applicant) to *asked* (e-mail with an upload link sent once, by staff) to *letter received* (the referee uploaded, or staff uploaded it for them).

## 2. Walkthroughs

Five walkthroughs of the running legacy application, one per kind of user, each about ten minutes. Read them with the legacy application open at `http://20.115.166.31/`. Screenshots were taken on 2026-12-04 (UTC) from that application, viewport 1280×900, with every host other than `20.115.166.31` blocked (the pages also try to load Google Analytics, Google and UserVoice; nothing breaks when they are blocked).

### Before you start

- **Data.** Run the setup script once with a suffix of your own: `cd docs/briefing && npm ci && npx playwright install chromium && node setup-walkthrough-data.mjs r2` (any 2–12 letters or digits not used before). It talks only to `20.115.166.31` and blocks every other host. Below, `<P>` stands for `rr-c4-brief-<suffix>` (the screenshots were taken with `<P>` = `rr-c4-brief-wk1`). The script creates, through the legacy pages only:
  - the position **`<P>-Assistant Professor of Walkthrough Chemistry`**, created by `rmchem`, accepted by `admin01`, with "Show Education", "Show Current Position", "Allow Faculty Review" on, required files Cover Letter, CV and Publication, 1 publication and 1 reference required, recruitment rep e-mail `<P>-rep@example.com`; committee: `chair01` and `comm01` as "Committee", `fac01` as "Faculty";
  - an applicant account `<P>-applicant@example.com` (password in the sign-ins file), for a reader who wants to skip account creation;
  - locally, small PDF files in `docs/briefing/pdf/` (not committed) (`<P>-cv.pdf`, `<P>-cover-letter.pdf`, `<P>-publication.pdf`, `<P>-reference-letter.pdf`, `<P>-staff-search-plan.pdf`, `<P>-staff-job-description.pdf`) to upload in the steps below.
- **Sign-ins.** The setup script writes the applicant's password to `docs/briefing/signins.local.md`, which git ignores. The sign-ins used for the screenshots are in the run's working area, `rr-c4-scratch/briefing/signins.local.md`, never committed. Staff users need no password. Staff and committee users do not use the sign-in form: open the fake campus sign-on URL given in each walkthrough (self-signed certificate; accept the browser warning). **Do not click "Admin Functions" or "Committee Review" on the home page while signed out, and do not click "If you have a Kerberos ID, click here to login."**: they send the browser to the organization's real campus sign-on (`cas.ucdavis.edu`), which is not part of this environment.
- **Earlier runs' data.** Lists and the mail catcher also show what earlier runs of the setup script and of these walkthroughs created (other suffixes, e.g. `rr-c4-brief-wk1-…`, the data of the screenshots). Where a step names a position, person or e-mail, look for the one with **your** `<P>`; counts of positions in lists below are without those extra rows.
- **One browser per person.** Staff and applicant sign-ins share one cookie. Use a separate private window for each walkthrough, or sign out ("Welcome: …" menu, "Logout") before switching user.
- **Order.** The walkthroughs can be read in any order, but to follow them in the browser, do them in this order: Applicant (1), Staff (3), Admin (4), Referee (2), Committee and faculty (5). The referee needs the request e-mail that the admin sends in walkthrough 4, step 9; the committee walkthrough shows the letter the referee uploads.
- **Shared machine.** Do not accept, edit or apply to anything whose name does not start with your `<P>`: position 1 ("Assistant Professor of Synthetic Chemistry"), the pending "Lecturer in Analytical Chemistry" and the seeded accounts belong to the test fixtures.
- Menus: the header's right side shows "Welcome: …" with a small arrow; **hover over it** to open the menu.

---

### 1. Applicant: create an account, apply, sign out and in

Who: anyone. A person becomes an applicant by creating an account on the site (e-mail and password); there is no approval.

1. **Page:** Home, `/`.
   **Do:** Hover over "Welcome: View Login Options" at the top right.
   **Expect:** A menu: "Sign In (Existing Users)", "Create Account (New Applicants)", "In Progress Applications", "View Positions", "Admin Functions". The page itself shows three image buttons: "View Positions", "Admin Functions", "Committee Review" (no sign-in link on the page itself).
   **Story:** S-01.04.01, S-01.04.03
   ![Home page with the visitor menu open](briefing/shots/applicant-01-home.png)

2. **Page:** View Positions, `/viewPositions.aspx`.
   **Do:** Click the "View Positions" image button.
   **Expect:** Link "View Applications In Progress", the text "To apply or view description for a position, please click on the position title.", and a table "Position/Department", "Posted", "Review Date". Your `<P>-Assistant Professor of Walkthrough Chemistry` is listed (department "Department of Chemistry (Synthetic)"), with the newest posted first, above the seeded "Assistant Professor of Synthetic Chemistry".
   **Story:** S-02.01.01, S-02.01.02, S-02.01.03
   ![Public list of open positions](briefing/shots/applicant-02-view-positions.png)

3. **Page:** Position Details, `/PositionDetails.aspx?PositionID=<id>&Title=…`.
   **Do:** Click the title `<P>-Assistant Professor of Walkthrough Chemistry`.
   **Expect:** A "Position Details" box: Position Title, Position Number, Review Date, Department(s), "References: 1 Required", "Publications: 1 Required", Description, "Position Description: Download". At the bottom: "You must log in to apply to this position.", "Existing Users: Click here to log in", "New Users: Click here to create a new account". A "Department of Chemistry" banner at the top right.
   **Story:** S-02.03.01, S-02.03.02, S-02.03.03, S-02.03.04
   ![Position details seen by a visitor](briefing/shots/applicant-03-position-details.png)

4. **Page:** Create User, `/Login/CreateUser.aspx?ReturnURL=…PositionDetails…`.
   **Do:** Click "Click here to create a new account". Fill in E-mail `<P>-walker@example.com`, Password and Confirm Password (a password of your own with at least 8 characters and one symbol; note it), Security Question `<P> first school`, Security Answer `riverside`.
   **Expect:** A "Create Account" form with exactly these five fields and, below them, "Your password must be at least 8 characters long and contain at least 1 'symbol(s)' (non-alphanumeric) such as !@#$%^&*()_+=;/? (anything that is not A-Z or 0-9)." The button is "Finish"; the password rule text is shown in green.
   **Story:** S-01.01.01, S-01.01.02, S-01.01.03
   ![Create account form, filled in](briefing/shots/applicant-04-create-account.png)

5. **Page:** Position Details again.
   **Do:** Click "Finish".
   **Expect:** You are back on the position's details page (the return address), already signed in: the header reads "Welcome: `<P>-walker@example.com`", and the sign-in prompt is replaced by the button "Apply For This Position". No e-mail is sent for a new account.
   **Story:** S-01.01.06, S-02.03.05
   ![Signed in at once, back on the position](briefing/shots/applicant-05-after-create.png)

6. **Page:** Position Details.
   **Do:** Hover over "Welcome: `<P>-walker@example.com`".
   **Expect:** Menu "Logout", "View Positions", "In Progress Applications".
   **Story:** S-01.04.02
   ![Menu of a signed-in applicant](briefing/shots/applicant-06-signed-in-menu.png)

7. **Page:** Home, `/Default.aspx`.
   **Do:** Click "Logout" in that menu.
   **Expect:** The home page, header back to "Welcome: View Login Options". No message.
   **Story:** S-01.03.01
   ![After signing out](briefing/shots/applicant-07-after-sign-out.png)

8. **Page:** Login, `/login.aspx`.
   **Do:** Hover over the menu, click "Sign In (Existing Users)". Enter User Name/Email `<P>-walker@example.com` and a wrong password, click "Log In".
   **Expect:** The page "You have requested a secure UC Davis Web page.", the Kerberos link, "OR", and a "Log In" box: "User Name/Email:", "Password:", checkbox "Remember me next time.", button "Log In", links "New User?" and "Forgot Password?". After the wrong password, in red: "Your login attempt was not successful. Please try again." The user name is kept, the password is emptied. There is no limit on attempts.
   **Story:** S-01.02.01, S-01.02.04, S-01.02.05
   ![Failed sign-in](briefing/shots/applicant-08-sign-in-wrong-password.png)

9. **Page:** Login, then Home.
   **Do:** Type the right password (leave "Remember me next time." unticked) and click "Log In".
   **Expect:** The home page `/Default.aspx` with "Welcome: `<P>-walker@example.com`". (The red message from step 8 stays visible until you click.)
   **Story:** S-01.02.02, S-01.02.03
   ![Sign-in form with the right password](briefing/shots/applicant-09-sign-in.png)
   ![Signed in, on the home page](briefing/shots/applicant-10-after-sign-in.png)

10. **Page:** Position Application, `/Applicant/App.aspx?ApplicationID=<n>`.
    **Do:** Menu, "View Positions", click your position's title, click "Apply For This Position".
    **Expect:** Heading "`<P>-Assistant Professor of Walkthrough Chemistry` Application". Left, the steps with a red X (incomplete) or blue check (complete): Home (check), Contact Information, Education Information, References, Current Position, CV, Cover Letter, Publications, Confidential Survey. Right, "Home": "You are applying to the … position. For full consideration, please have your application finalized by <review date>.", "Contact `<P>-rep@example.com` if you have any questions.", the instructions, and a "Finalize Application" button. The steps shown follow the position's settings (education and current position switched on; CV, Cover Letter, Publication requested). Note the footer on this page reads "CAESDO Recruitments Version: 1.0.0.0" without the "Questions or Comments?" link that the other pages show.
    **Story:** S-03.01.01, S-03.03.01, S-03.03.02, S-03.03.03
    ![Application overview, nothing done yet](briefing/shots/applicant-11-application-home.png)

11. **Page:** Position Application, Home.
    **Do:** Click "Finalize Application" now, before filling anything.
    **Expect:** In red under the instructions: "You must complete the following step(s) before finalizing your application:" and, in alphabetical order, Confidential Survey, Contact Information, Cover Letter, Current Position, CV, Education Information, Publications, References. Nothing is submitted.
    **Story:** S-03.10.01
    ![Finalize refused, with the missing steps](briefing/shots/applicant-12-finalize-too-early.png)

12. **Page:** Position Application, Contact Information.
    **Do:** Click "Contact Information". Fill First Name `Robin`, Last Name `<P>-Walker`, Address 1 `1 Walkthrough Way`, City `Davis`, State `CA`, Zip `95616`, Country `USA`, Phone Number `530-555-0142`. Email is already filled with the account e-mail. Click "Update".
    **Expect:** The form "Primary Contact Information" ("Enter the information of where you would like to be contacted regarding this position"). After "Update": back on Home with "Contact Information successfully completed" in green; the step now has a check mark.
    **Story:** S-03.04.01, S-03.03.04
    ![Contact information form](briefing/shots/applicant-13-contact-information.png)
    ![Contact information saved](briefing/shots/applicant-14-contact-saved.png)

13. **Page:** Position Application, Education Information.
    **Do:** Click "Education Information". Terminal Degree Date `5/15/2020`, Awarding Institute `<P> University`, Discipline `Chemistry`, Research Field `Catalysis`, Advisor `Dr. Example`. Click "Update".
    **Expect:** Form "Terminal Degree Information". After "Update": Home with "Education Information successfully completed". (A date in the future would first raise a browser confirmation about an expected degree date.)
    **Story:** S-03.05.01, S-03.05.02
    ![Education form](briefing/shots/applicant-15-education-information.png)
    ![Education saved](briefing/shots/applicant-16-education-saved.png)

14. **Page:** Position Application, References.
    **Do:** Click "References".
    **Expect:** "Extramural reviewers should be people from outside UC Davis. Letters will be requested from the references you have provided at a later date in the process.", an "Add Reference" image button with "[1 More Reference Requested]" in brown, "Existing References:" "No References Added", and the checkbox "Done Uploading References".
    **Story:** S-03.07.03
    ![References, none yet](briefing/shots/applicant-17-references-empty.png)

15. **Page:** Position Application, References, dialog "Add/Update Reference".
    **Do:** Click the "Add Reference" image. Fill Title `Dr.`, First Name `Sam`, Last Name `<P>-Referee`, Academic / Professional Title `Professor`, Institute / Organization `<P> Institute`, Department `Chemistry`, Area of Expertise `Catalysis`, Address 1 `2 Referee Road`, City `Sacramento`, State `CA`, Zip `95814`, Country `USA`, Phone Number `916-555-0177`, Email `<P>-referee@example.com`. Click "Add Reference".
    **Expect:** The dialog closes; you stay on References; the grid gains a row with "Edit", the name "Dr. Sam `<P>`-Referee" (column "Name:"), the e-mail `<P>-referee@example.com` (column "Email:") and "Remove"; the "[1 More Reference Requested]" hint is gone. No e-mail goes to the referee at this point.
    **Story:** S-03.07.01, S-03.07.02, S-03.07.03
    ![Add reference dialog, filled in](briefing/shots/applicant-18-add-reference.png)
    ![Reference added](briefing/shots/applicant-19-reference-added.png)

16. **Page:** Position Application, References.
    **Do:** Tick "Done Uploading References".
    **Expect:** The page posts back to Home with "References successfully completed". (Ticking it would also complete the step with no reference at all.)
    **Story:** S-03.07.04
    ![References marked done](briefing/shots/applicant-20-references-done.png)

17. **Page:** Position Application, Current Position.
    **Do:** Click "Current Position". Title `Postdoctoral Scholar`, Institution/Organization `<P> University`, Department `Chemistry`, Address 1 `3 Lab Lane`, City `Davis`, State `CA`, Zip `95616`, Country `USA`. Click "Update".
    **Expect:** No field is marked required. Home with "Current Position successfully completed".
    **Story:** S-03.06.01
    ![Current position form](briefing/shots/applicant-21-current-position.png)

18. **Page:** Position Application, CV.
    **Do:** Click "CV", choose `pdf/<P>-cv.pdf`, click "Upload".
    **Expect:** "Please upload your file as a PDF Document. Maximum file size allowed is 10 MB.", a file chooser and "Upload". Afterwards Home with "CV successfully completed". The CV tab never lists the uploaded file.
    **Story:** S-03.08.01, S-03.03.04
    ![CV step](briefing/shots/applicant-22-cv.png)
    ![CV uploaded](briefing/shots/applicant-23-cv-uploaded.png)

19. **Page:** Position Application, Cover Letter.
    **Do:** Click "Cover Letter", choose `pdf/<P>-cover-letter.pdf`, click "Upload".
    **Expect:** Same as CV plus a checkbox " I do not wish to upload a cover letter." (either completes the step). Home with "Cover Letter successfully completed".
    **Story:** S-03.08.01, S-03.08.03
    ![Cover letter step](briefing/shots/applicant-24-cover-letter.png)

20. **Page:** Position Application, Publications.
    **Do:** Click "Publications", choose `pdf/<P>-publication.pdf`, click "Upload". Then tick "Done Uploading Publications".
    **Expect:** "This position description requests 1 publications, although recent graduates may not have that many. …", "Existing Publication Files [1 More Publication Requested]:". After the upload you stay on the tab and the file name appears as a link with a remove icon, the hint gone. Ticking "Done Uploading Publications" returns to Home with "Publications successfully completed".
    **Story:** S-03.08.04, S-03.08.05, S-03.08.06
    ![Publications step](briefing/shots/applicant-25-publications.png)
    ![Publication uploaded](briefing/shots/applicant-26-publication-uploaded.png)

21. **Page:** In Progress Applications, `/Applicant/ViewApplicationsInProgress.aspx`.
    **Do:** Menu, "In Progress Applications". Then click the position title to resume.
    **Expect:** "Viewing Applications Currently In Progress" and a table "Applied Position", "Last Updated", "Email", "Files Uploaded" with one row: your position, today's date, `<P>-walker@example.com`, `3`. Clicking the title reopens the application.
    **Story:** S-03.02.01, S-03.02.02
    ![In-progress list](briefing/shots/applicant-27-in-progress-list.png)

22. **Page:** Position Application, Confidential Survey.
    **Do:** Click "Confidential Survey", click "Show Details" to open the legal notice, choose Sex `Female`, Ethnicity `White/Caucasian (including the Middle East)`, Recruitment Source `UC Davis Position Announcement`, click "I Agree".
    **Expect:** "Confidential Survey Legal Notification" with the Department of Labor, non-discrimination, affirmative action and privacy texts; the note "While you need not fill out any fields, you must read and press the 'I agree' button …"; radio lists for Sex and Ethnicity (grouped under American Indian, Asian/Pacific Islander, Black, Hispanic, White), six Recruitment Source checkboxes; buttons "I Agree" and "Reset". After "I Agree": Home with "Confidential Survey successfully completed". Ticking a Recruitment Source needs a click on the box itself, not its words. Right after "I Agree" the survey tab still shows your choices; when you open the application again later, the survey's answers are not shown (the step stays complete).
    **Story:** S-03.09.01, S-03.09.02
    ![Survey, filled in](briefing/shots/applicant-28-confidential-survey.png)
    ![Survey saved; every step checked](briefing/shots/applicant-29-survey-saved.png)

23. **Page:** Application Submitted, `/Applicant/ApplicationSubmitted.aspx`.
    **Do:** Click "Finalize Application".
    **Expect:** "Thank you for submitting your application." and "Click here to return to the Recruitments home page" (no breadcrumb on this page). The application can no longer be changed.
    **Story:** S-03.10.02
    ![Application submitted](briefing/shots/applicant-30-application-submitted.png)

24. **Page:** In Progress Applications.
    **Do:** Menu, "In Progress Applications".
    **Expect:** "No In Progress Applications Found". A submitted application is not listed anywhere for the applicant. (Applying to the same position again, or opening the old application address, shows the "Thank you for submitting your application." page.)
    **Story:** S-03.02.01, S-03.01.02
    ![In-progress list after submitting](briefing/shots/applicant-31-in-progress-after-submit.png)

25. **Page:** Mail catcher, `http://20.115.166.31:5000`.
    **Do:** Open the mail catcher and click the message "Application submission confirmation" addressed to `<P>-walker@example.com` (there may be others from earlier runs). The mail catcher shows times in your computer's local time zone.
    **Expect:** From `<P>-rep@example.com` (the position's recruitment rep), To `<P>-walker@example.com` (the contact e-mail of step 12), body "Your application for the `<P>`-Assistant Professor of Walkthrough Chemistry position at the University of California, Davis, has been successfully received.  We appreciate your interest in our position." The mail catcher shows every message the application sent, including other people's.
    **Story:** S-03.10.03
    ![Confirmation e-mail in the mail catcher](briefing/shots/applicant-31b-confirmation-mail.png)

26. **Page:** Home, then Login, then Home.
    **Do:** Menu, "Logout". Then menu, "Sign In (Existing Users)", sign in again with `<P>-walker@example.com` and the password.
    **Expect:** After logout, "Welcome: View Login Options"; after sign-in, the home page with "Welcome: `<P>-walker@example.com`".
    **Story:** S-01.03.01, S-01.02.02
    ![Signed out](briefing/shots/applicant-32-signed-out.png)
    ![Signed in again](briefing/shots/applicant-33-signed-in-again.png)

---

### 2. Referee: upload a reference letter

Who: a person an applicant named as a reference. Referees have no account; they get a role only through the link in the e-mail that staff send (walkthrough 4, step 9). The link is the only credential.

Before you start: walkthrough 4, step 9 must have sent the reference request.

1. **Page:** Mail catcher, `http://20.115.166.31:5000`.
   **Do:** Open the mail catcher.
   **Expect:** The inbox lists (newest first) "Reference Request for `<P>`-Walker, Robin", the "Position … Created" messages to `recruitments-admin@example.edu`, and "Application submission confirmation".
   **Story:** S-07.01.06
   ![Mail catcher inbox](briefing/shots/referee-01-mail-catcher.png)

2. **Page:** Mail catcher, the reference request.
   **Do:** Click "Reference Request for `<P>`-Walker, Robin".
   **Expect:** From `<P>-rep@example.com`, To `<P>-referee@example.com`, **Bcc `recruitments-admin@example.edu`**, Subject "Reference Request for `<P>`-Walker, Robin" (applicant as "Last, First"). The body is the position's reference template with its fields filled in: "Dear Dr. `<P>`-Referee,", "Robin `<P>`-Walker has applied for the `<P>`-Assistant Professor of Walkthrough Chemistry position in Department of Chemistry (Synthetic). …", the link "Click here to upload reference letter", and the rep's name.
   **Story:** S-07.01.06, S-10.03.02, S-10.03.03, S-10.03.04
   ![Reference request e-mail](briefing/shots/referee-02-reference-request-mail.png)

3. **Page:** Upload Reference, `//UploadReference.aspx?ID=<code>`.
   **Do:** Click "Click here to upload reference letter" (it may open in a new tab).
   **Expect:** The link's address has a double slash after the host (`http://20.115.166.31//UploadReference.aspx?ID=…`); the page opens anyway. "Reference for `<P>`-Walker, Robin", "Please upload your file as a PDF Document. Maximum file size allowed is 10 MB.", a file chooser and "Upload". No sign-in.
   **Story:** S-04.01.01
   ![Referee upload page](briefing/shots/referee-03-upload-reference.png)

4. **Page:** Upload Reference Success, `/UploadReferenceSuccess.aspx`.
   **Do:** Choose `pdf/<P>-reference-letter.pdf` and click "Upload".
   **Expect:** "Reference Letter Uploaded Successfully", "You will recieve an email confirmation shortly." (sic), "Go to the Homepage". The stored letter has "CONFIDENTIAL" in red across the top of every page (seen when the committee downloads it, walkthrough 5, step 5).
   **Story:** S-04.02.01, S-04.04.03
   ![Upload succeeded](briefing/shots/referee-04-upload-success.png)

5. **Page:** Mail catcher.
   **Do:** Look for a message "Reference Upload Confirmation" to `<P>-referee@example.com`.
   **Expect:** In our run **no confirmation arrived**, although the page promised one; the mail catcher's "Sessions" tab shows no connection at that time. The application ignores a failed send (by design), so the referee is not told. If one does arrive, its subject is "Reference Upload Confirmation". (No screenshot: nothing to show.)
   **Story:** S-04.02.04
6. **Page:** Upload Reference File Exists Error, `/UploadReferenceFileExistsError.aspx`.
   **Do:** Open the same link from the e-mail again.
   **Expect:** "Reference Letter Could Not Be Uploaded", "There is already a reference file associated with the link you used and it is no longer valid", "Go to the Homepage".
   **Story:** S-04.01.03
   ![Link used a second time](briefing/shots/referee-05-link-used-again.png)

7. **Page:** Upload Reference Error, `/UploadReferenceError.aspx`.
   **Do:** Open `http://20.115.166.31/UploadReference.aspx?ID=<P>-not-a-real-link`.
   **Expect:** "Reference Letter Could Not Be Uploaded", "You can not upload a reference through the provided URL", "Please check your link to ensure it is correct."
   **Story:** S-04.01.02
   ![Wrong link](briefing/shots/referee-06-wrong-link.png)

---

### 3. Staff (recruitment manager): create a position and see it pending

Who: `rmchem`, a recruitment manager for the Chemistry department. Staff roles (Admin, Recruitment Manager, Department User) and their departments come from the campus permission system (CATBERT), not from this application; staff sign in through the campus sign-on (here a fake one).

1. **Page:** Admin Home Page, `/Authorized/AdminIndex.aspx`.
   **Do:** Open `https://20.115.166.31/cas/devlogin?username=rmchem&returnUrl=/Authorized/AdminIndex.aspx&app=http://20.115.166.31` (accept the certificate warning).
   **Expect:** Breadcrumb "Home > Administration", "Welcome: Casey Chemmanager (Synthetic)", ten image buttons: View Positions, Closed Positions, Create Positions, Reminder Emails, Unsolicited References, Application List, Committee List, Committee Management, Reports, Upload Files; and "Check out the new features in Recruitments version 2". (An admin also has Pending Positions and Manage Users, walkthrough 4.)
   **Story:** S-09.01.02, S-09.03.01
   ![Admin index for a recruitment manager](briefing/shots/staff-01-admin-index.png)

2. **Page:** Admin Home Page.
   **Do:** Hover over "Welcome: Casey Chemmanager (Synthetic)".
   **Expect:** Menu "Administrative Index", "View Open Positions", "View Pending Positions", "Create Position", "Logout" (the same for every staff role).
   **Story:** S-09.02.02
   ![Staff menu](briefing/shots/staff-02-staff-menu.png)

3. **Page:** Position Management, `/Authorized/PositionManagement.aspx`.
   **Do:** Click the "Create Positions" image. Fill: Position Title `<P>-Lecturer in Walkthrough Staff Demo`; Position Number `<suffix>-02`; Review Date `3/1/2027`; Department: choose `Chemistry`, click "Add Department" (a grid appears with "Home Dept" ticked); Recruitment Representative `<P> Staff Demo Rep`; Recruitment Rep Phone Number `530-555-0101`; Recruitment Rep Email `<P>-staffrep@example.com`; Search Plan (PDF): `pdf/<P>-staff-search-plan.pdf`; Summary: any text; Reference Template v2: click into the editor, type a sentence, then click "Applicant Name" and "Upload Link" in the "Template Fields" box at the right (they insert `{ApplicantName}` and `{UploadLink}`); Full job description (PDF): `pdf/<P>-staff-job-description.pdf`; Number of Required References `2`; Required File Types: tick `CV`. Leave "Allow Applications" ticked and every field not named here (for example Required Publications, Show Education, Show Current Position) at its default.
   **Expect:** "Create Position", "Fields in blue are required"; the fields above; file types Cover Letter, CV, Dissertation, Extension Interests, Letter Of Rec, Publication, Research Interests, Resume, Teaching Interests, Transcript; checkboxes "Allow Applications" (ticked), "Allow Faculty Review", "Closed"; button "Create!". Do not tick "Dissertation": an application to such a position can never be finalized.
   **Story:** S-05.01.01, S-05.01.02, S-05.01.03, S-05.01.04, S-05.01.05, S-05.01.06, S-05.01.07, S-05.01.08, S-05.01.09
   ![Create position form, filled in](briefing/shots/staff-03-create-position-form.png)

4. **Page:** Position Management.
   **Do:** Click "Create!".
   **Expect:** In our run the first click **did not submit**: "Please correct the following errors:" and "* Reference Template Required" appeared at the top and bottom, although the editor contains text. Clicking "Create!" a second time submitted the form (the files chosen were kept). Expect the same.
   **Story:** S-05.01.09, S-05.01.11
   ![First click: reference template reported missing](briefing/shots/staff-03b-create-error.png)

5. **Page:** Position Modified, `/Authorized/PositionModified.aspx`.
   **Do:** Click "Create!" again.
   **Expect:** "Position Successfully Created or Modified.", "Note: If a new position was created, it will need to be reviewed and accepted by an administrator before it can accept applications.", "Click here to return to the Recruitments Administration Page". An e-mail "CAESDO Recruitments: Position '`<P>`-Lecturer in Walkthrough Staff Demo' Created" goes to `recruitments-admin@example.edu` (see the mail catcher).
   **Story:** S-05.01.11
   ![Position created](briefing/shots/staff-04-position-created.png)

6. **Page:** View Positions (staff), `/Authorized/viewPositionsAdmin.aspx`.
   **Do:** Menu, "View Open Positions".
   **Expect:** "Position/Department", "Posted", "Review Date", "Applicants"; only Chemistry positions (a recruitment manager sees only his departments' positions); the new position is **not** listed, because it is pending.
   **Story:** S-05.02.01, S-05.02.03
   ![Staff open positions, without the pending one](briefing/shots/staff-05-view-positions.png)

7. **Page:** Error, `/Error.aspx?reason=auth`.
   **Do:** Menu, "View Pending Positions".
   **Expect:** "An Error Has Occured Of Type: Authentication Error", "Please try your request again. If problems continue contact AppRequests@caes.ucdavis.edu for support.", "Go to the Homepage". Only an admin can see pending positions, although the menu offers the link to every staff role.
   **Story:** S-05.03.01
   ![Pending list refused to a recruitment manager](briefing/shots/staff-06-pending-not-allowed.png)

8. **Page:** View Positions (public), `/viewPositions.aspx`.
   **Do:** Open `http://20.115.166.31/viewPositions.aspx`.
   **Expect:** The new position is not on the public list either. It becomes visible only after an admin accepts it (walkthrough 4).
   **Story:** S-02.01.01
   ![Public list without the pending position](briefing/shots/staff-07-public-list-without-it.png)

---

### 4. Admin: accept a position, work on applications

Who: `admin01`, holding the Admin role in the campus permission system; sees every department.

Before you start: walkthrough 3 (a pending position) and walkthrough 1 (a submitted application).

1. **Page:** Admin Home Page, `/Authorized/AdminIndex.aspx`.
   **Do:** Open `https://20.115.166.31/cas/devlogin?username=admin01&returnUrl=/Authorized/AdminIndex.aspx&app=http://20.115.166.31`.
   **Expect:** "Welcome: Avery Admin (Synthetic)" and twelve image buttons: the ten of walkthrough 3 plus "Pending Positions" and "Manage Users".
   **Story:** S-09.03.01
   ![Admin index for an admin](briefing/shots/admin-01-admin-index.png)

2. **Page:** Admin Home Page.
   **Do:** Hover over the "Welcome: …" header.
   **Expect:** The same staff menu as in walkthrough 3, step 2.
   **Story:** S-09.02.02
   ![Admin menu](briefing/shots/admin-02-admin-menu.png)

3. **Page:** View Pending Positions, `/Authorized/ViewPositionsPending.aspx`.
   **Do:** Click the "Pending Positions" image.
   **Expect:** "Position/Department", "Posted", "Review Date", "Accept"; your `<P>-Lecturer in Walkthrough Staff Demo` and the seeded "Lecturer in Analytical Chemistry", each with "Accept Position". **Do not accept the seeded one.**
   **Story:** S-05.03.01
   ![Pending positions](briefing/shots/admin-03-pending-positions.png)

4. **Page:** View Pending Positions.
   **Do:** On the row of `<P>-Lecturer in Walkthrough Staff Demo`, click "Accept Position"; the browser asks "You are about to accept the `<P>`-Lecturer in Walkthrough Staff Demo."; click OK.
   **Expect:** The row disappears; only "Lecturer in Analytical Chemistry" remains. No e-mail is sent.
   **Story:** S-05.03.02
   ![After accepting](briefing/shots/admin-04-after-accept.png)

5. **Page:** View Positions (staff), `/Authorized/viewPositionsAdmin.aspx`.
   **Do:** Menu, "View Open Positions".
   **Expect:** All departments' open positions, newest first: `<P>-Lecturer in Walkthrough Staff Demo` (Applicants `0`), `<P>-Assistant Professor of Walkthrough Chemistry` (`1`), the seeded Chemistry and Plant Genomics positions. The title opens the edit form; the number opens the applicant list.
   **Story:** S-05.02.01, S-05.02.03, S-05.02.04
   ![Staff open positions for an admin](briefing/shots/admin-05-open-positions.png)

6. **Page:** View Positions (public), `/viewPositions.aspx`.
   **Do:** Open `http://20.115.166.31/viewPositions.aspx`.
   **Expect:** The accepted position is now on the public list. (The seeded "Associate Professor of Plant Genomics", open on the staff list, is not on the public list.)
   **Story:** S-02.01.01
   ![Public list after acceptance](briefing/shots/admin-06-public-list.png)

7. **Page:** Applications List, `/Authorized/ApplicationsList.aspx`.
   **Do:** Back to the Admin index, click "Application List", choose `<P>-Assistant Professor of Walkthrough Chemistry (1 Application)`.
   **Expect:** Columns "Interview", "Get References", "No Consideration" (checkboxes), "Applicant Name" (`<P>-Walker, Robin`, a link), "Email", "Submitted" (`True`), "Submit Date"; a "Show Submitted Only" checkbox; links "Update Applications List", "Preview Reference Email", "Email References"; a collapsed "+ See References To Be Emailed".
   **Story:** S-07.01.01, S-07.01.02
   ![Applications list](briefing/shots/admin-07-application-list.png)

8. **Page:** Applications List.
   **Do:** Tick "Interview" and "Get References" on the applicant's row, click "Update Applications List", then click "Show Details" under "+ See References To Be Emailed".
   **Expect:** "Application List Updated"; the boxes stay ticked; the panel shows the note about unsaved changes, "The following references will be emailed when you click "Email References"", and a row "Sam `<P>`-Referee", `<P>-referee@example.com`, "`<P>`-Walker, Robin".
   **Story:** S-07.01.03, S-07.01.04
   ![Flags saved, references to be e-mailed](briefing/shots/admin-08-application-list-updated.png)

9. **Page:** Applications List.
   **Do:** Click "Email References"; the browser asks "You are about to email all references for the Short Listed applicants" (the selection is in fact by "Get References"); click OK.
   **Expect:** In our run the **first** attempt showed in red "The Following References Were Not Sent Emails: Sam `<P>`-Referee (`<P>`-Walker, Robin )" and nothing reached the mail catcher; clicking "Email References" a **second** time showed "All References Successfully Emailed" in green and the request arrived (walkthrough 2). If you see the red message, click again; once a reference has been e-mailed it is not e-mailed again.
   **Story:** S-07.01.06, S-07.01.07
   ![First attempt: not sent](briefing/shots/admin-09-references-emailed.png)

10. **Page:** Committee Management, `/Authorized/CommitteeManagement.aspx`.
    **Do:** Admin index, "Committee Management", choose `<P>-Assistant Professor of Walkthrough Chemistry (1 Application)`. Look only; do not click "Update Access".
    **Expect:** Columns "Committee", "Faculty", "Reviewer" (checkboxes), "LoginID", "First Name", "Last Name", "Department": chair01 and comm01 with "Committee" ticked, fac01 with "Faculty" ticked (set by the setup script). People listed are the Chemistry department's member pool. Below, "Add Additional Member" (it needs the campus directory, which is not reachable here). There is no way to make someone "chair" on this page.
    **Story:** S-06.02.01, S-06.02.02, S-06.02.04
    ![Committee of the walkthrough position](briefing/shots/admin-10-committee-management.png)

11. **Page:** View Applications, `/Authorized/viewApplications.aspx?PositionID=<id>`.
    **Do:** Menu, "View Open Positions", click the Applicants number `1` on `<P>-Assistant Professor of Walkthrough Chemistry`.
    **Expect:** "Viewing Applicants for the `<P>`-Assistant Professor of Walkthrough Chemistry position. [View Search Plan (PDF)]", "Show Submitted Only" (ticked), columns "Applicant Name", "Email", "Current Position" (`<P> University -- Postdoctoral Scholar`), "PhD Information" (`5/15/2020` with "+/-"), "Submitted" `True`, "Submit Date".
    **Story:** S-07.06.01, S-08.02.01, S-08.02.02, S-08.02.05
    ![Applicant list (staff)](briefing/shots/admin-11-view-applications.png)

12. **Page:** Application Review, `/Authorized/ApplicationReview.aspx?ApplicationID=<n>`.
    **Do:** Click `<P>-Walker, Robin`.
    **Expect:** Read-only boxes "Contact Information" (no e-mail or country shown), "Ph.D. Award Information", "Current Position"; "References" with red "Confidential References:" and a row "View", "Dr. Sam `<P>`-Referee", e-mail, "Notified" (the date of the request sent in step 9; "Not Notified" before a request), "File" ("Download File" once the referee has uploaded); "Files": Cover Letter, CV, Publication with their file names as links; buttons "Download All Files" and "Download All Files + References".
    **Story:** S-07.06.02, S-08.03.02, S-08.03.03, S-08.03.04, S-08.03.07, S-08.04.01
    ![Application review (staff); this screenshot was taken before the request of step 9 was sent, so it shows "Not Notified" where you will see the date](briefing/shots/admin-12-application-review.png)

---

### 5. Committee member and faculty member: review applications

Who: campus users whose login staff added to a position's committee on Committee Management (walkthrough 4, step 10). They need no staff role. `chair01` and `comm01` are "Committee" on the walkthrough position (`chair01` is presumably chair on the seeded position 1, but the pages cannot make anyone chair); `fac01` is "Faculty", which works only while the position has "Allow Faculty Review" on. No seeded user is a "Reviewer"; a reviewer sees what a faculty member sees.

1. **Page:** Review, `/Review/Index.aspx`.
   **Do:** Open `https://20.115.166.31/cas/devlogin?username=chair01&returnUrl=/Review/Index.aspx&app=http://20.115.166.31`.
   **Expect:** "Welcome: Morgan Chair (Synthetic)", "Committee Members:" with "Individual Review" and "Biographical Data Spreadsheet". Hovering over the header shows the applicant's menu: "Logout", "View Positions", "In Progress Applications" (no staff items).
   **Story:** S-08.01.01, S-09.02.03
   ![Review home, committee member](briefing/shots/committee-01-review-home.png)

2. **Page:** Application Choice, `/Review/ApplicationChoice.aspx`.
   **Do:** Click "Individual Review".
   **Expect:** "Position/Department", "Review Date", "Applicants": the seeded "Assistant Professor of Synthetic Chemistry" (2) and `<P>-Assistant Professor of Walkthrough Chemistry` (1).
   **Story:** S-08.01.02, S-08.01.03
   ![Positions to review](briefing/shots/committee-02-position-choice.png)

3. **Page:** View Applications, `/Review/viewApplications.aspx?PositionID=<id>`.
   **Do:** Click `<P>-Assistant Professor of Walkthrough Chemistry`.
   **Expect:** The same applicant list as staff see (walkthrough 4, step 11).
   **Story:** S-08.02.01, S-08.02.02, S-08.02.07
   ![Applicant list, committee](briefing/shots/committee-03-applicants.png)

4. **Page:** Application Review, `/Review/ApplicationReview.aspx?ApplicationID=<n>`.
   **Do:** Click `<P>-Walker, Robin`.
   **Expect:** The same boxes as the staff view. After walkthrough 2, the reference row shows "Notified" with the date of the request and "Download File".
   **Story:** S-08.03.01, S-08.03.03, S-08.03.04, S-08.03.07
   ![Application review, committee](briefing/shots/committee-04-application.png)

5. **Page:** Application Review.
   **Do:** Click "Download File" in the references row; the browser asks "This is a confidential file."; click OK.
   **Expect:** A download named `<P>-reference-letter.pdf`; the PDF carries "CONFIDENTIAL" in red at the top of the page. (No screenshot: a file download.)
   **Story:** S-08.03.06, S-04.04.03
6. **Page:** Biographical Data Spreadsheet, `/Review/BiographicalSelection.aspx`.
   **Do:** Click "Review" in the breadcrumb (or reopen `/Review/Index.aspx`), click "Biographical Data Spreadsheet". Choose "Position:" `<P>-Assistant Professor of Walkthrough Chemistry (1 Application)`, untick "Output To Excel File", click "Open Spreadsheet".
   **Expect:** The page is replaced by a bare table (no header or menu): "Name", "PhD Award Date", "PhD Institution", "PhD Discipline", "PhD ResearchField", "PhD Advisor", "Current Position", "Status", "Comments"; one row, Status "Submitted", Comments empty. With the box ticked, the same table downloads as `Biographical.xls`. Use the browser's Back button to return.
   **Story:** S-08.05.01, S-08.05.02, S-08.05.03, S-08.05.05
   ![Spreadsheet choice](briefing/shots/committee-05-biographical-selection.png)
   ![Spreadsheet on screen](briefing/shots/committee-06-biographical-spreadsheet.png)

7. **Page:** Review, `/Review/Index.aspx` (faculty member).
   **Do:** Sign out (menu, "Logout") or use a new private window, then open `https://20.115.166.31/cas/devlogin?username=fac01&returnUrl=/Review/Index.aspx&app=http://20.115.166.31`.
   **Expect:** "Welcome: Jamie Faculty (Synthetic)", "Faculty Members And Reviewers:" with only "Review Candidates" (no spreadsheet).
   **Story:** S-08.01.01, S-06.02.04
   ![Review home, faculty member](briefing/shots/faculty-01-review-home.png)

8. **Page:** Application Choice, then View Applications, then Application Review.
   **Do:** Click "Review Candidates", then the walkthrough position, then `<P>-Walker, Robin`.
   **Expect:** The same two positions (both have "Allow Faculty Review" on), the same applicant list and the same application, including "Download File" for the confidential letter.
   **Story:** S-08.01.02, S-08.02.01, S-08.03.01, S-08.03.06
   ![Positions, faculty](briefing/shots/faculty-02-position-choice.png)
   ![Applicant list, faculty](briefing/shots/faculty-03-applicants.png)
   ![Application, faculty](briefing/shots/faculty-04-application.png)

## 3. Glossary

Terms the design and the rest of the documents use that a newcomer would not know. "Seen" gives the walkthrough and step (A = applicant 1, R = referee 2, S = staff 3, D = admin 4, C = committee and faculty 5); "—" where nothing on screen shows it.

| Term | Meaning | Seen |
|---|---|---|
| Legacy | The existing Recruitments application (ASP.NET WebForms, .NET Framework 4.0) at commit `31ee882`, as copied into `schraj/recruitments-legacy`. | everywhere |
| Slice | The part being rebuilt: creating an applicant account, signing in (wrong password, "Remember me") and signing out. | A 1–9, A 26 |
| Applicant account | E-mail, password, security question and answer, created by the applicant. The e-mail is the sign-in name. | A 4 |
| Sign-in name | What the applicant typed in "User Name/Email:" at sign-in, kept exactly as typed (letter case, spaces); shown after "Welcome:". | A 5, A 9 |
| Security question and answer | Free text chosen at account creation, used only by password reset (not rebuilt). | A 4 |
| Remember me | The "Remember me next time." box on the sign-in page: the sign-in then survives closing the browser (it still ends after 120 minutes without use). | A 8–9 |
| Return address (`ReturnUrl`) | The page a visitor asked for before being sent to sign in; after signing in they are taken back there. Addresses on other sites are ignored. | A 4–5 |
| Error page | `Error.aspx?reason=…`: "An Error Has Occured Of Type: …" with a link home. | S 7 |
| Profile | The applicant's name, address and phone; one per account, shared by all their applications. | A 12 |
| Position | A job opening created by staff. | S 3 |
| Pending / accept | A new position waits on the Admins' pending list until an Admin clicks "Accept Position"; only then is it public. | S 6–7, D 3–4 |
| Allow Applications | Position checkbox; off hides an accepted position from the public. | S 3 |
| Allow Faculty Review | Position checkbox; faculty and reviewers can read the applications only while it is on. | S 3, C 7–8 |
| Closed | Position checkbox; a closed position leaves every open list. | S 3 |
| Review date | Shown as the date by which applications should be finalized ("for full consideration"); nothing enforces it. | A 2, A 10 |
| Recruitment representative | The position's contact person; their e-mail is the sender of the submission confirmation and of reference requests. | S 3, A 25 |
| Department / home department | Campus units a position belongs to; the first added is the "Home Dept". Staff other than Admins see only their departments' positions. | S 3 |
| CATBERT | The campus permission system that says which staff role (Admin, Recruitment Manager, User) a campus login holds for this application, and for which departments. | S 1 |
| CAS / campus sign-on | The campus single sign-on that staff, committee members and faculty use. Here a fake one at `/cas/devlogin`. | S 1 |
| Kerberos link | "If you have a Kerberos ID, click here to login." on the sign-in page: the way staff reach the campus sign-on from there. | A 8 |
| Application step | One part of the application page (Contact Information, Education, References, Current Position, a document, Publications, Confidential Survey), each marked complete or not. Which steps appear depends on the position. | A 10 |
| Finalize | Submitting the application; refused while any required step is incomplete. | A 11, A 23 |
| In progress / submitted | An application is in progress until finalized; submitted is final. | A 21, A 24 |
| Reference / referee | A person the applicant names on the References step; the referee is that person when they upload their letter. | A 15, R 3 |
| Reference request, upload link | The e-mail staff send to referees ("Email References"), with a personal link to upload one letter. The link is the referee's only credential. | D 9, R 2–3 |
| Reference template / template fields | The text of the reference request, per position, with fields in braces (`{ApplicantName}`, `{UploadLink}`) filled in when sent. | S 3, R 2 |
| Interview, Get References, No Consideration | Staff marks on an application in the Applications List. "Get References" selects whose referees get a request. | D 7–8 |
| Committee member, faculty member, reviewer | Campus users listed on a position (Committee Management) who may read its applications; faculty and reviewers only while "Allow Faculty Review" is on, reviewers without the letters. | D 10, C 1–8 |
| Member pool | The people a department keeps as possible committee members (Committee List). | D 10 |
| Confidential Survey | The voluntary equal-opportunity survey every applicant must at least acknowledge ("I Agree"). | A 22 |
| Biographical Data Spreadsheet | A one-table summary of a position's applicants for committee members. | C 6 |
| Mail catcher | A test mail server in this environment that keeps every e-mail the application sends, readable at port 5000. | A 25, R 1 |
| Parity | Showing that the new application behaves as legacy does: the same browser tests run against both, and every difference is listed with its reason. | — |
| Spec, driver | A spec is one browser test of a story; a driver does on one application what a user would do and reads what a user would read, so the same spec runs on both applications. | — |
| Difference kinds | How each difference from legacy is classed in `docs/differences.md`: `approved-change` (owner's items, the security floor, and, on the operator's instruction in #415, the new application's look), `legacy-bug` (a fixed defect, pinned by a spec on legacy), `unobservable-fix` (a defect fixed where legacy cannot show it), `one-side-only` (only one application can run the test). | — |
| Security floor | The minimum security and operation rules the new application keeps whatever legacy does: limits on repeated sign-in and account-creation attempts, encrypted mail, safe defaults, security headers, a health check. | — |
| Story, quality requirement, statement | A story (`S-…`) is one thing a user does or sees; a quality requirement (`QR-…`) is a guarantee that is not a user action; a statement (`A…`, in the design) is a rule the build must keep, each with the test that fails if it is broken. | — |

## 4. What this briefing cannot tell you

Everything above comes from the legacy code, its database scripts, its help pages, the upstream tracker and the running copy. Those show **what** the application does, not **why** the organization works this way, nor what it does in production. These are the business questions I could not answer; each is an open issue labelled `req:question`, with the assumption the rewrite proceeds on. The first group bears on the slice being rebuilt.

**Bearing on the slice (accounts, sign-in, sign-out)**

| Question | Issue | Why the code cannot settle it |
|---|---|---|
| Must an applicant's sign-in name be kept apart from staff login IDs? Today an applicant who registers with a staff member's login ID as "e-mail" is, by the code, treated as that staff member. | [Q-02 #4](https://github.com/schraj/rr-c4-app/issues/4) | Whether any real applicant account collides with a staff login is in the production data, which is not available. |
| Must the security question and answer stay? They exist only for password reset, which this slice does not rebuild. | [Q-06 #8](https://github.com/schraj/rr-c4-app/issues/8) | A policy choice; the code just collects them. |
| Should an account marked inactive be refused at sign-in? Nothing in the application ever marks one inactive. | [Q-01 #3](https://github.com/schraj/rr-c4-app/issues/3) | Someone may set the flag directly in the database; the code cannot show whether they do. |
| Where should the change-password link go (owner item GH#7), and should changing a password require signing in? | [Q-04 #6](https://github.com/schraj/rr-c4-app/issues/6) | The page exists but nothing links to it; the intent is not written down. |
| Should the new application keep Google Analytics and the UserVoice feedback widget? | [Q-03 #5](https://github.com/schraj/rr-c4-app/issues/5) | Whether anyone still reads those reports is outside the code. |
| When someone signed in as staff opens an applicant page, should they be signed out? | [Q-14 #16](https://github.com/schraj/rr-c4-app/issues/16) | The code does it; whether it is wanted is not recorded. |
| Which address should system e-mails come from? | [Q-34 #36](https://github.com/schraj/rr-c4-app/issues/36) | Configured outside the repository. |

**Beyond the slice (recorded for the parts not rebuilt)**

| Question | Issue |
|---|---|
| May an applicant start or finalize an application after the deadline, or after the position closed? | [Q-11 #13](https://github.com/schraj/rr-c4-app/issues/13) |
| Should editing contact details on one application change them on the applicant's other (even submitted) applications? | [Q-13 #15](https://github.com/schraj/rr-c4-app/issues/15) |
| Should applicants see what they uploaded, and their submitted applications? | [Q-15 #17](https://github.com/schraj/rr-c4-app/issues/17) |
| May an applicant change or remove a reference once its letter was requested or received? | [Q-16 #18](https://github.com/schraj/rr-c4-app/issues/18) |
| Should a referee's upload link stop working at some point? | [Q-07 #9](https://github.com/schraj/rr-c4-app/issues/9) |
| Should reference requests skip letters already received (GH#3) and unsubmitted applications? Who gets the blind copy of every request? | [Q-24 #26](https://github.com/schraj/rr-c4-app/issues/26), [Q-25 #27](https://github.com/schraj/rr-c4-app/issues/27) |
| Which positions may a Department User see and act on? | [Q-19 #21](https://github.com/schraj/rr-c4-app/issues/21) |
| Who should be told that a new position waits for acceptance? | [Q-18 #20](https://github.com/schraj/rr-c4-app/issues/20) |
| Is closing with a Final Recruitment Report still part of the process? | [Q-20 #22](https://github.com/schraj/rr-c4-app/issues/22) |
| How are committee chairs assigned (no page creates one)? | [Q-22 #24](https://github.com/schraj/rr-c4-app/issues/24) |
| Should committee members see unfinished applications, and should their access end when a position closes? | [Q-30 #32](https://github.com/schraj/rr-c4-app/issues/32), [Q-29 #31](https://github.com/schraj/rr-c4-app/issues/31) |
| Should the system record who created, changed, accepted or closed a position? | [Q-23 #25](https://github.com/schraj/rr-c4-app/issues/25) |
| Was the application reminder run on a schedule in production, how often, and to whom? | [Q-31 #33](https://github.com/schraj/rr-c4-app/issues/33), [Q-32 #34](https://github.com/schraj/rr-c4-app/issues/34) |
| Is the bulk upload web service still used by anything outside the application? | [Q-10 #12](https://github.com/schraj/rr-c4-app/issues/12) |

The remaining questions (Q-05, Q-08, Q-09, Q-12, Q-17, Q-21, Q-26 to Q-28, Q-33, Q-35) are listed on the requirements page, `docs/requirements.html`.
