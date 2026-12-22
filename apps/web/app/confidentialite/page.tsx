import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";

export const metadata: Metadata = { title: "Confidentialité · Kipway", alternates: { canonical: "/confidentialite" } };

export default function Confidentialite() {
  return (
    <LegalPage
      title="Confidentialité"
      sections={[
        { title: "L'essentiel", body: <p>Kipway fonctionne sans compte. Nous ne vous demandons ni nom, ni email, ni moyen de paiement, et nous ne vendons aucune donnée.</p> },
        { title: "Votre recherche", body: <p>Les lieux ou adresses, l&apos;étape et la date saisies servent uniquement à calculer votre route et à trouver des hôtels. Elles sont transmises à nos fournisseurs de cartes et d&apos;itinéraires (IGN, MapTiler, OSRM, OpenStreetMap) et de données hôtelières (via RapidAPI). Votre navigateur charge aussi directement la carte et les photos depuis leurs serveurs, qui reçoivent alors votre adresse IP.</p> },
        { title: "Hébergement et mesure d'audience", body: <p>Le site est hébergé par Vercel, aux États-Unis, qui traite les données techniques de connexion. Vercel Analytics mesure les visites sans cookie.</p> },
        { title: "Cookies", body: <p>Kipway dépose un seul cookie, conservé un an, pour ne pas réafficher le tutoriel. Les sites de réservation vers lesquels vous êtes redirigé appliquent leur propre politique de cookies.</p> },
        { title: "Vos droits", body: <p>Vous pouvez demander l&apos;accès à vos données, leur correction ou leur suppression à <a href="mailto:contact@kipway.fr">contact@kipway.fr</a>, et adresser une réclamation à la CNIL (cnil.fr).</p> },
      ]}
    />
  );
}
