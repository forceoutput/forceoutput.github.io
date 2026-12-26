export type SubmissionStatus = 'pending' | 'approved' | 'rejected';

export type Submission = {
	id: number;
	email: string;
	name: string;
	profileUrl: string;
	blogTitle: string;
	blogUrl: string;
	status: SubmissionStatus;
	createdAt: string;
	reviewedAt: string | null;
	reviewedBy: string | null;
	rejectionNote: string | null;
};

/** What applicants see of their own submissions. Nothing about the reviewer. */
export type OwnSubmission = Pick<
	Submission,
	'id' | 'blogTitle' | 'blogUrl' | 'status' | 'createdAt' | 'rejectionNote'
>;

export type PossibleDuplicate = Pick<
	Submission,
	'id' | 'email' | 'blogTitle' | 'blogUrl' | 'status'
>;

export const STATUS_LABELS: Record<SubmissionStatus, string> = {
	pending: '承認待ち',
	approved: '承認済み',
	rejected: '却下'
};

export const LIMITS = { name: 50, blogTitle: 200, url: 2000, rejectionNote: 500 };

const dateFormat = new Intl.DateTimeFormat('ja-JP', {
	dateStyle: 'medium',
	timeStyle: 'short',
	timeZone: 'Asia/Tokyo'
});

export function formatDate(iso: string) {
	return dateFormat.format(new Date(iso));
}
