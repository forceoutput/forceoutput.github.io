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
	/** 1: declared that AI generated 80% or more of the text, 0: not declared, null: never asked */
	mostlyAi: 0 | 1 | null;
	/** Which post of the year it was among everyone's when it was submitted, null: not counted */
	articleNumber: number | null;
};

/** What applicants see of their own submissions. Nothing about the reviewer. */
export type OwnSubmission = Pick<
	Submission,
	| 'id'
	| 'blogTitle'
	| 'blogUrl'
	| 'status'
	| 'createdAt'
	| 'rejectionNote'
	| 'mostlyAi'
	| 'articleNumber'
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

export function mostlyAiLabel(mostlyAi: Submission['mostlyAi']) {
	if (mostlyAi === null) return '不明';
	return mostlyAi ? '文章生成の8割以上が AI によるもの' : '申告なし';
}

export const LIMITS = { name: 50, blogTitle: 200, url: 2000, rejectionNote: 500 };

const dateFormat = new Intl.DateTimeFormat('ja-JP', {
	dateStyle: 'medium',
	timeStyle: 'short',
	timeZone: 'Asia/Tokyo'
});

export function formatDate(iso: string) {
	return dateFormat.format(new Date(iso));
}
