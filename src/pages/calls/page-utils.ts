export type Meeting = {
	id: string;
	joinUrl: string;
	startsAt: number;
	endsAt: number;
	instant: boolean;
	video: boolean;
	scheduled?: boolean;
	title?: string;
	ownerId?: string;
	canManage?: boolean;
};

export type MeetingsList = { meetings: Meeting[]; canSchedule: boolean };

async function failure(response: Response): Promise<never> {
	const body = (await response.json().catch(() => ({}))) as { error?: unknown };
	throw new Error(typeof body.error === "string" ? body.error : `HTTP ${response.status}`);
}

export async function fetchMeetings(): Promise<MeetingsList> {
	const response = await fetch("/api/calls/meetings");
	if (!response.ok) return failure(response);
	const body = (await response.json()) as { meetings: Meeting[]; canSchedule?: boolean };
	return { meetings: body.meetings, canSchedule: body.canSchedule === true };
}

/** Starts a call now, with video or voice only; the answer is the address to open. */
export async function startCall(video: boolean): Promise<{ joinUrl: string }> {
	const response = await fetch("/api/calls/meetings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ video }) });
	if (!response.ok) return failure(response);
	return (await response.json()) as { joinUrl: string };
}

/** Schedules a future association call. Board, officer, manager, and admin only. */
export async function scheduleCall(input: { title: string; startsAt: string; endsAt: string; video: boolean }): Promise<{ joinUrl: string }> {
	const response = await fetch("/api/calls/meetings", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ title: input.title, startsAt: input.startsAt, endsAt: input.endsAt || undefined, video: input.video }),
	});
	if (!response.ok) return failure(response);
	return (await response.json()) as { joinUrl: string };
}

/** Updates title or times of a call the signed-in account may manage. */
export async function updateCall(id: string, input: { title: string; startsAt: string; endsAt: string }): Promise<void> {
	const response = await fetch(`/api/calls/meetings?id=${encodeURIComponent(id)}`, {
		method: "PATCH",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ title: input.title, startsAt: input.startsAt, endsAt: input.endsAt }),
	});
	if (!response.ok) return failure(response);
}

/** Deletes a room the signed-in account may manage: everyone inside leaves and the link stops working. */
export async function deleteCall(id: string): Promise<void> {
	const response = await fetch(`/api/calls/meetings?id=${encodeURIComponent(id)}`, { method: "DELETE" });
	if (!response.ok) return failure(response);
}

/** `datetime-local` value for a stored instant, in the browser's zone. */
export function toLocalInput(ms: number): string {
	const date = new Date(ms);
	const pad = (value: number) => String(value).padStart(2, "0");
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** ISO instant from a `datetime-local` value. Empty stays empty so the API can apply its default end. */
export function fromLocalInput(value: string): string {
	if (!value.trim()) return "";
	const date = new Date(value);
	return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}
