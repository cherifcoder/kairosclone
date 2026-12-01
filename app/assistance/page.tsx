export default function AssistancePage() {
  return (
    <article className="card prose" style={{ maxWidth: 820, margin: "0 auto" }}>
      <h1>Assistance</h1>
      <h2>Le micro ne fonctionne pas</h2>
      <p>Autorisez l&apos;accès au micro dans les réglages de votre navigateur. Utilisez HTTPS ou localhost. Si la reconnaissance vocale n&apos;est pas disponible, saisissez votre texte manuellement : les analyses restent possibles.</p>
      <h2>Les données ne se synchronisent pas</h2>
      <p>Vérifiez que le fichier <code>.env.local</code> contient une variable <code>MONGODB_URI</code> valide et que votre cluster autorise les connexions depuis votre adresse IP.</p>
      <h2>L&apos;agent IA répond trop brièvement</h2>
      <p>L&apos;agent local gratuit fonctionne sans clé externe. Pour des réponses plus variées, définissez <code>AI_API_KEY</code>, <code>AI_BASE_URL</code> et <code>AI_MODEL</code> dans votre environnement.</p>
      <h2>Supprimer mes données</h2>
      <p>Rendez-vous dans Profil puis « Supprimer mon compte ». Cette action est irréversible.</p>
    </article>
  );
}
