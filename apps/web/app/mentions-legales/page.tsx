import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";

export const metadata: Metadata = { title: "Mentions légales · Kipway", alternates: { canonical: "/mentions-legales" } };

export default function MentionsLegales() {
  return (
    <LegalPage
      title="Mentions légales"
      sections={[
        { title: "Éditeur", body: <p>Kipway est édité par un particulier, à titre non professionnel. Conformément à la loi pour la confiance dans l&apos;économie numérique, l&apos;éditeur a choisi de rester anonyme. Contact : <a href="mailto:contact@kipway.fr">contact@kipway.fr</a></p> },
        { title: "Hébergeur", body: <p>Vercel Inc., 440 N Barranca Avenue #4133, Covina, CA 91723, États-Unis — vercel.com</p> },
        { title: "Prix et réservations", body: <p>Kipway ne vend pas de nuitées. Les prix et disponibilités viennent de sites de réservation tiers et sont donnés à titre indicatif : seuls ceux affichés sur le site de réservation font foi. La position des hôtels sur la carte et les détours peuvent être approximatifs.</p> },
        { title: "Liens de réservation", body: <p>Les liens mènent directement aux sites de réservation. Kipway ne perçoit aucune commission.</p> },
        { title: "Cartographie", body: <p>© MapTiler, © les contributeurs d&apos;OpenStreetMap. Recherche d&apos;adresses : IGN, Base Adresse Nationale.</p> },
      ]}
    />
  );
}
