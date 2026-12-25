/** Jolene’s December 24 briefing; shared by seed and targeted CMS migration. */
export const heroCaption = '';
export const generalEmail = 'hello@maisoncoiffure.nl';
export const appointmentEmail = 'appointment@maisoncoiffure.nl';
export const onLocationGroupCopy = 'Maison Coiffure can also come to you, for groups of 4 or more, in Amsterdam or within 5 km of the city.';
export const coachingLede = 'A real coaching session while I cut or colour your hair, with a little extra time to talk. In a place you might not expect.';
export const previousPatterns = "**I look at patterns, not just situations.** The manager who never listens, the partner who leaves every decision to you, the job you keep outgrowing. Often the situation changes and the pattern stays the same. Together we look at what keeps repeating, where you learned it and what it once did for you. Most patterns started out as a clever solution. They've just outlived their use.";
export const coachingPatterns = `**I look at patterns, not just situations.** The one who feels low, can't say why and feels guilty about that too. The one who keeps overthinking and never arrives at an answer. The one who gets stressed the moment their partner is sad, even when it isn't their fault. The one who struggles to say no and always tries to please others.

Often there is a pain underneath that you've been avoiding without realising it. That was a clever solution once. It helped you belong, stay safe or keep things going. But you take it with you to the next job, the next team, the next relationship. The faces change and you find yourself in the same place again.

You don't need to have a problem to come and talk. Maybe you just have a question. Or a feeling. Or a worry. We start there and look together at what's underneath. Most of the time, we find something you're glad to know.`;
export function updateCoachingBody(body: string): string {
  return body.replace("Coaching isn't therapy and doesn't replace it. If I notice you need a different kind of help, I'll tell you honestly and help you find it. ", '')
    .replace(/\n\n_"You don't need a crisis\. You do need a question, or to be willing to find one\."_/, '');
}
export function addSchoolCity(text: string): string {
  return text.replace(/Nederlandse Kappersakademie(?! in Amsterdam)/g, 'Nederlandse Kappersakademie in Amsterdam');
}
