"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Alert, Button, Checkbox, confirmDestructive, Dialog, DialogContent, DialogHeader, DialogTitle, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, EmptyState, Input, Label, List, ListRow, Panel, SkeletonRows } from "@mailflare/plugin-sdk/host/design-system";
import { ChevronDown, Phone } from "@mailflare/plugin-sdk/host/components/icons";
import { useLanguage } from "@mailflare/plugin-sdk/host/components/language-provider";
import { deleteCall, fetchMeetings, fromLocalInput, scheduleCall, startCall, toLocalInput, updateCall, type Meeting } from "./page-utils";

const noChanges = () => () => undefined;

function meetingKind(meeting: Meeting, t: ReturnType<typeof useLanguage>["t"]): string {
	if (meeting.scheduled) return t("videoCalls.page.scheduled");
	if (meeting.instant) return t("videoCalls.page.instant");
	return t("videoCalls.page.event");
}

/** The Calls page: start a call now, schedule one when allowed, and manage the rooms this account can see. */
export default function VideoCallsPage() {
	const { t } = useLanguage();
	const queryClient = useQueryClient();
	const [copied, setCopied] = useState<string | null>(null);
	const [scheduleTitle, setScheduleTitle] = useState("");
	const [scheduleStart, setScheduleStart] = useState("");
	const [scheduleEnd, setScheduleEnd] = useState("");
	const [scheduleVideo, setScheduleVideo] = useState(true);
	const [editing, setEditing] = useState<Meeting | null>(null);
	const [editTitle, setEditTitle] = useState("");
	const [editStart, setEditStart] = useState("");
	const [editEnd, setEditEnd] = useState("");
	// The top bar belongs to the layout, so the start button is sent there.
	const headerSlot = useSyncExternalStore(noChanges, () => document.getElementById("calls-header-slot"), () => null);
	const meetings = useQuery({ queryKey: ["calls"], queryFn: fetchMeetings });
	const start = useMutation({
		mutationFn: startCall,
		onSuccess: ({ joinUrl }) => {
			window.open(joinUrl, "_blank", "noopener");
			void queryClient.invalidateQueries({ queryKey: ["calls"] });
		},
	});
	const schedule = useMutation({
		mutationFn: scheduleCall,
		onSuccess: () => {
			setScheduleTitle("");
			setScheduleStart("");
			setScheduleEnd("");
			setScheduleVideo(true);
			void queryClient.invalidateQueries({ queryKey: ["calls"] });
		},
	});
	const save = useMutation({
		mutationFn: ({ id, title, startsAt, endsAt }: { id: string; title: string; startsAt: string; endsAt: string }) => updateCall(id, { title, startsAt, endsAt }),
		onSuccess: () => {
			setEditing(null);
			void queryClient.invalidateQueries({ queryKey: ["calls"] });
		},
	});
	const remove = useMutation({
		mutationFn: deleteCall,
		onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["calls"] }),
	});
	const error = start.error?.message ?? schedule.error?.message ?? save.error?.message ?? remove.error?.message ?? (meetings.isError ? meetings.error.message : null);
	const rows = meetings.data?.meetings ?? [];
	const canSchedule = meetings.data?.canSchedule === true;

	async function copy(id: string, url: string) {
		await navigator.clipboard.writeText(url).catch(() => undefined);
		setCopied(id);
		setTimeout(() => setCopied((current) => (current === id ? null : current)), 2000);
	}

	async function askDelete(id: string) {
		if (await confirmDestructive({ title: t("videoCalls.page.deleteTitle"), message: t("videoCalls.page.deleteMessage"), confirmLabel: t("videoCalls.page.delete") })) remove.mutate(id);
	}

	function openEdit(meeting: Meeting) {
		setEditing(meeting);
		setEditTitle(meeting.title ?? "");
		setEditStart(toLocalInput(meeting.startsAt));
		setEditEnd(toLocalInput(meeting.endsAt));
	}

	return (
		<div className="mx-auto max-w-3xl space-y-6">
			{headerSlot && createPortal(
				<div role="group" className="flex gap-px">
					<Button className="rounded-r-none px-4" disabled={start.isPending} onClick={() => start.mutate(true)}>{start.isPending ? t("videoCalls.page.starting") : t("videoCalls.page.start")}</Button>
					<DropdownMenu>
						<DropdownMenuTrigger asChild>
							<Button className="rounded-l-none px-2" disabled={start.isPending} aria-label={t("videoCalls.page.startAudio")}><ChevronDown size={16} /></Button>
						</DropdownMenuTrigger>
						<DropdownMenuContent>
							<DropdownMenuItem icon={<Phone size={16} />} onSelect={() => start.mutate(false)}>{t("videoCalls.page.startAudio")}</DropdownMenuItem>
						</DropdownMenuContent>
					</DropdownMenu>
				</div>,
				headerSlot,
			)}
			{error && <Alert tone="danger" role="alert">{error}</Alert>}
			{canSchedule && (
				<Panel className="space-y-3 p-4">
					<p className="font-medium text-fg">{t("videoCalls.page.scheduleTitle")}</p>
					<form
						className="grid gap-3"
						onSubmit={(event) => {
							event.preventDefault();
							const startsAt = fromLocalInput(scheduleStart);
							if (!startsAt) return;
							schedule.mutate({ title: scheduleTitle, startsAt, endsAt: fromLocalInput(scheduleEnd), video: scheduleVideo });
						}}
					>
						<div className="grid gap-1">
							<Label htmlFor="call-schedule-title">{t("videoCalls.page.titleLabel")}</Label>
							<Input id="call-schedule-title" value={scheduleTitle} onChange={(event) => setScheduleTitle(event.target.value)} maxLength={200} />
						</div>
						<div className="grid gap-1">
							<Label htmlFor="call-schedule-start">{t("videoCalls.page.startsAt")}</Label>
							<Input id="call-schedule-start" type="datetime-local" value={scheduleStart} onChange={(event) => setScheduleStart(event.target.value)} required />
						</div>
						<div className="grid gap-1">
							<Label htmlFor="call-schedule-end">{t("videoCalls.page.endsAt")}</Label>
							<Input id="call-schedule-end" type="datetime-local" value={scheduleEnd} onChange={(event) => setScheduleEnd(event.target.value)} />
						</div>
						<Label className="flex items-center gap-2 text-sm text-fg">
							<Checkbox checked={scheduleVideo} onChange={(event) => setScheduleVideo(event.target.checked)} />
							{t("videoCalls.page.modeVideo")}
						</Label>
						<Button type="submit" disabled={schedule.isPending}>{t("videoCalls.page.schedule")}</Button>
					</form>
				</Panel>
			)}
			{meetings.isPending && <SkeletonRows />}
			{meetings.data && rows.length === 0 && <EmptyState>{t("videoCalls.page.empty")}</EmptyState>}
			{rows.length > 0 && (
				<List aria-label={t("videoCalls.page.list")}>
					{rows.map((meeting) => (
						<ListRow key={meeting.id} className="items-center justify-between gap-3">
							<div className="min-w-0">
								<p className="font-medium text-fg">{meeting.title?.trim() || meetingKind(meeting, t)} · {meeting.video ? t("videoCalls.page.modeVideo") : t("videoCalls.page.modeAudio")}</p>
								<p className="text-sm text-fg-muted">{meetingKind(meeting, t)} · {new Date(meeting.startsAt).toLocaleString()}</p>
							</div>
							<div className="flex shrink-0 items-center gap-2">
								<Button variant="outline" size="sm" onClick={() => void copy(meeting.id, meeting.joinUrl)}>{copied === meeting.id ? t("videoCalls.page.copied") : t("videoCalls.page.copy")}</Button>
								{meeting.canManage && <Button variant="outline" size="sm" onClick={() => openEdit(meeting)}>{t("videoCalls.page.edit")}</Button>}
								{(meeting.canManage !== false) && <Button variant="outline" size="sm" disabled={remove.isPending} onClick={() => void askDelete(meeting.id)}>{t("videoCalls.page.delete")}</Button>}
								<Button asChild size="sm"><a href={meeting.joinUrl} target="_blank" rel="noopener noreferrer">{t("videoCalls.page.join")}</a></Button>
							</div>
						</ListRow>
					))}
				</List>
			)}
			<Dialog open={editing !== null} onOpenChange={(open) => { if (!open) setEditing(null); }}>
				<DialogContent>
					<DialogHeader><DialogTitle>{t("videoCalls.page.details")}</DialogTitle></DialogHeader>
					<form
						className="grid gap-3"
						onSubmit={(event) => {
							event.preventDefault();
							if (!editing) return;
							const startsAt = fromLocalInput(editStart);
							const endsAt = fromLocalInput(editEnd);
							if (!startsAt || !endsAt) return;
							save.mutate({ id: editing.id, title: editTitle, startsAt, endsAt });
						}}
					>
						<div className="grid gap-1">
							<Label htmlFor="call-edit-title">{t("videoCalls.page.titleLabel")}</Label>
							<Input id="call-edit-title" value={editTitle} onChange={(event) => setEditTitle(event.target.value)} maxLength={200} />
						</div>
						<div className="grid gap-1">
							<Label htmlFor="call-edit-start">{t("videoCalls.page.startsAt")}</Label>
							<Input id="call-edit-start" type="datetime-local" value={editStart} onChange={(event) => setEditStart(event.target.value)} required />
						</div>
						<div className="grid gap-1">
							<Label htmlFor="call-edit-end">{t("videoCalls.page.endsAt")}</Label>
							<Input id="call-edit-end" type="datetime-local" value={editEnd} onChange={(event) => setEditEnd(event.target.value)} required />
						</div>
						<div className="flex justify-end gap-2">
							<Button type="button" variant="outline" onClick={() => setEditing(null)}>{t("videoCalls.page.cancel")}</Button>
							<Button type="submit" disabled={save.isPending}>{t("videoCalls.page.save")}</Button>
						</div>
					</form>
				</DialogContent>
			</Dialog>
		</div>
	);
}
