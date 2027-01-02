/** What sending a request does, in the words on its button. */
export interface SendingWords {
    button: string;
    /** Shown before the click when sending also approves. */
    note: string;
}

/**
 * Whoever may approve a request approves it by sending it, except one about themselves. The approval
 * chain of a company can still name somebody else, so the note says so and the answer of the API is
 * what the person is told afterwards.
 */
export function sendingWords(mayApprove: boolean, aboutMe: boolean): SendingWords {
    if (!mayApprove) return { button: 'Send for approval', note: '' };
    if (aboutMe) return { button: 'Send for approval', note: 'This is about you, so somebody else has to approve it.' };
    return { button: 'Save and approve', note: 'You may approve this, so it counts at once. It only waits when your approval chain names somebody else.' };
}

/** What the person who sent a request is told. */
export const sentText = (noun: string, status?: string) => (status?.toLowerCase() === 'approved' ? `${noun} saved and approved` : `${noun} sent. It waits for approval now.`);
