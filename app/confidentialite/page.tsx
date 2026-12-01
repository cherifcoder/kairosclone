export default function ConfidentialitePage() {
  return (
    <article className="card prose" style={{ maxWidth: 820, margin: "0 auto" }}>
      <h1>Confidentialité</h1>
      <p className="muted">Ce projet est une démonstration indépendante inspirée du concept d&apos;entraînement à l&apos;oral. Il n&apos;est pas affilié à l&apos;application Kairos originale.</p>
      <h2>Données collectées</h2>
      <p>Nous enregistrons votre nom, votre adresse e-mail, un mot de passe haché, vos préférences, vos séances d&apos;entraînement et vos conversations. L&apos;audio n&apos;est conservé que si vous activez l&apos;option correspondante dans votre profil.</p>
      <h2>Utilisation</h2>
      <p>Les données servent uniquement à vous proposer vos exercices, vos statistiques et vos échanges avec l&apos;agent IA. Elles sont stockées dans la base MongoDB que vous configurez vous-même.</p>
      <h2>Analyse vocale</h2>
      <p>La transcription et les mesures de voix sont réalisées dans votre navigateur lorsque c&apos;est possible. Elles sont indicatives et ne constituent pas un diagnostic médical.</p>
      <h2>Suppression</h2>
      <p>Vous pouvez supprimer votre compte et l&apos;ensemble de vos données depuis la page Profil. Pour toute question, consultez la page Assistance.</p>
    </article>
  );
}
