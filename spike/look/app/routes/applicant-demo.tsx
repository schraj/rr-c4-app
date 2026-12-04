import { Frame } from "../frame";
// A signed-in applicant's page, for the menu overlay spike only (no session behind it).
// Text, checkboxes and radios sit right under the menu: Simple.css makes checkboxes and radios
// position: relative, so they are the content most likely to paint over an absolute submenu.
export default function ApplicantDemo() {
  const boxes = Array.from({ length: 14 }, (_, i) => i);
  return (
    <Frame crumb="Applicant Home" menu="applicant">
      <p>{boxes.map((i) => <span key={i}><input type="checkbox" id={`cb${i}`} defaultChecked={i % 2 === 0} /><label htmlFor={`cb${i}`}>c{i}</label> </span>)}</p>
      <p>{boxes.map((i) => <span key={i}><input type="radio" name="r" id={`rb${i}`} defaultChecked={i === 7} /><label htmlFor={`rb${i}`}>r{i}</label> </span>)}</p>
      <p>SHOW-THROUGH TEST: this paragraph runs under the open submenu; none of its words may be seen through the submenu or catch a click meant for an item. SHOW-THROUGH TEST: this paragraph runs under the open submenu.</p>
      <h1>Applicant Home</h1>
      <p><a href="/not-available?under">A link under the menu</a></p>
    </Frame>
  );
}
