import Donations from "./donations";

export default function PokerMenu() {
  return (
    <div className="aboutUsMain">
      <img className="creatorsPic" alt="The Bytes4Gamers team" src="/aboutus-assets/grouppic.png" />
      <p>Created by:</p>
      <ul>
        <li>Mauro Serrano</li>
        <li>Fernado Abreu</li>
        <li>Diogo Paulo</li>
        <li>Gabriel Simões</li>
        <p></p>
      </ul>
      <Donations />
    </div>
  );
}
