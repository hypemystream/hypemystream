import { useRef, useEffect } from "react";
import { unwrapIpc } from "@hms/query-client";
import { queryOptions, useQueryClient, useQuery, useSuspenseQuery, useMutation } from "@tanstack/react-query";

export const ticketKeys = {
  all: ["tickets"],
  unread: () => [...ticketKeys.all, "unread"],
  list: () => [...ticketKeys.all, "list"],
  detail: (ticketId) => [...ticketKeys.all, "detail", ticketId],
  attachmentUrl: (ticketId, attachmentId) => [...ticketKeys.all, "attachment-url", ticketId, attachmentId],
};

const OPEN_TICKET_REFRESH_MS = 15000;
const TICKET_LIST_REFRESH_MS = 30000;

export const ticketOpts = {
  unread: () =>
    queryOptions({
      queryKey: ticketKeys.unread(),
      queryFn: () => window.api.getTicketUnread().then(unwrapIpc),
    }),
  list: () =>
    queryOptions({
      queryKey: ticketKeys.list(),
      queryFn: () => window.api.getTickets().then(unwrapIpc),
      refetchInterval: TICKET_LIST_REFRESH_MS,
    }),
  detail: (ticketId) =>
    queryOptions({
      queryKey: ticketKeys.detail(ticketId),
      queryFn: () => window.api.getTicket(ticketId).then(unwrapIpc),
      refetchInterval: OPEN_TICKET_REFRESH_MS,
    }),
  attachmentUrl: (ticketId, attachmentId) =>
    queryOptions({
      queryKey: ticketKeys.attachmentUrl(ticketId, attachmentId),
      queryFn: () => window.api.getTicketAttachmentUrl(ticketId, attachmentId).then(unwrapIpc),
    }),
};

export const useTicketUnread = () => {
  const qc = useQueryClient();
  const query = useQuery({ ...ticketOpts.unread(), refetchInterval: 120000 });
  const total = query.data?.total;
  const previous = useRef(total);
  useEffect(() => {
    if (total != null && previous.current != null && total > previous.current) {
      qc.invalidateQueries({ queryKey: ticketKeys.list() });
      qc.invalidateQueries({ queryKey: [...ticketKeys.all, "detail"] });
    }
    previous.current = total;
  }, [total, qc]);
  return query;
};

export const useTickets = () => useSuspenseQuery(ticketOpts.list());

export const useTicket = (ticketId) => {
  const qc = useQueryClient();
  const query = useSuspenseQuery(ticketOpts.detail(ticketId));
  const count = query.data.messages.length;
  const previous = useRef(count);
  useEffect(() => {
    if (count > previous.current) qc.invalidateQueries({ queryKey: ticketKeys.unread() });
    previous.current = count;
  }, [count, qc]);
  return query;
};

export const useCreateTicket = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input) => window.api.createTicket(input).then(unwrapIpc),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ticketKeys.list() });
    },
  });
};

export const useAddTicketMessage = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input) => window.api.addTicketMessage(input).then(unwrapIpc),
    onSuccess: (_data, input) => {
      qc.invalidateQueries({ queryKey: ticketKeys.detail(input.ticketId) });
    },
  });
};

export const useMarkTicketRead = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ticketId) => window.api.markTicketRead(ticketId).then(unwrapIpc),
    onSuccess: (_data, ticketId) => {
      qc.invalidateQueries({ queryKey: ticketKeys.unread() });
      qc.invalidateQueries({ queryKey: ticketKeys.detail(ticketId) });
    },
  });
};

export const usePickAndUploadTicketAttachment = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ticketId) => window.api.pickAndUploadTicketAttachment(ticketId).then(unwrapIpc),
    onSuccess: (data, ticketId) => {
      if (data) {
        qc.invalidateQueries({ queryKey: ticketKeys.detail(ticketId) });
      }
    },
  });
};
