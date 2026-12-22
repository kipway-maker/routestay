import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";

export const metadata: Metadata = { title: "Mentions légales · Kipway" };

// À compléter avant la mise en ligne : nom, statut, adresse, téléphone, SIRET
const EDITEUR = "";

export default function MentionsLegales() {
  return (
    <LegalPage
      title="Mentions légales"
      sections={[
        { title: "Éditeur", body: <>{EDITEUR && <p>{EDITEUR}</p>}<p>Contact : <a href="mailto:contact@kipway.fr">contact@kipway.fr</a></p></> },
        { title: "Hébergeur", body: <p>Vercel Inc., 440 N Barranca Avenue #4133, Covina, CA 91723, États-Unis — vercel.com</p> },
        { title: "Prix et réservations", body: <p>Kipway ne vend pas de nuitées. Les prix et disponibilités viennent de sites partenaires et sont donnés à titre indicatif : seuls ceux affichés sur le site de réservation font foi. La position des hôtels sur la carte et les détours peuvent être approximatifs.</p> },
        { title: "Liens partenaires", body: <p>Certains liens de réservation peuvent être affiliés : Kipway peut alors percevoir une commission, sans surcoût pour vous.</p> },
        { title: "Cartographie", body: <p>© MapTiler, © les contributeurs d&apos;OpenStreetMap.</p> },
      ]}
    />
  );
}
