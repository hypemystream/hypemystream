import { unwrapIpc } from "@hms/query-client";
import { queryOptions, useQuery, useSuspenseQuery, useQueryClient, useMutation } from "@tanstack/react-query";

export const mediaKeys = {
  all: ["media"],
  banner: () => [...mediaKeys.all, "banner"],
  changelogs: () => [...mediaKeys.all, "changelogs"],
  userAudio: () => [...mediaKeys.all, "userAudio"],
  bugReportCategories: () => [...mediaKeys.all, "bugReportCategories"],
  news: () => [...mediaKeys.all, "news"],
};

const STABLE_STALE_TIME = 5 * 60000;

export const mediaOpts = {
  banner: () =>
    queryOptions({
      queryKey: mediaKeys.banner(),
      queryFn: () => window.api.getBanner().then(unwrapIpc),
    }),
  changelogs: () =>
    queryOptions({
      queryKey: mediaKeys.changelogs(),
      queryFn: () => window.api.getChangelogs().then(unwrapIpc),
      staleTime: STABLE_STALE_TIME,
    }),
  userAudio: () =>
    queryOptions({
      queryKey: mediaKeys.userAudio(),
      queryFn: () => window.api.getUserAudio().then(unwrapIpc),
      staleTime: STABLE_STALE_TIME,
    }),
  bugReportCategories: () =>
    queryOptions({
      queryKey: mediaKeys.bugReportCategories(),
      queryFn: () => window.api.getBugReportCategories().then(unwrapIpc),
      staleTime: STABLE_STALE_TIME,
    }),
  news: () =>
    queryOptions({
      queryKey: mediaKeys.news(),
      queryFn: () => window.api.getNews().then(unwrapIpc),
      staleTime: STABLE_STALE_TIME,
    }),
};

export const useBanner = () => useQuery({ ...mediaOpts.banner(), refetchInterval: 15000 });
export const useChangelogs = () => useQuery(mediaOpts.changelogs());
export const useUserAudio = () => useSuspenseQuery(mediaOpts.userAudio());
export const useBugReportCategories = () => useQuery(mediaOpts.bugReportCategories());
export const useNews = () => useQuery(mediaOpts.news());

export const usePickAndUploadAudio = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => window.api.pickAndUploadAudio().then(unwrapIpc),
    onSuccess: (data) => {
      if (data) {
        qc.invalidateQueries({ queryKey: mediaKeys.userAudio() });
      }
    },
  });
};

const AUDIO_FILE_EXTENSIONS = ["mp3", "wav", "ogg", "webm"];
function isAudioFileName(name2) {
  const ext = name2.includes(".") ? (name2.split(".").pop() ?? "").toLowerCase() : "";
  return AUDIO_FILE_EXTENSIONS.includes(ext);
}

export const useUploadAudioFile = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (file) => {
      if (!isAudioFileName(file.name)) throw new Error("UNSUPPORTED_AUDIO_TYPE");
      const bytes = new Uint8Array(await file.arrayBuffer());
      return window.api.uploadAudioFile({ fileName: file.name, bytes }).then(unwrapIpc);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: mediaKeys.userAudio() });
    },
  });
};

export const useDeleteAudio = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => window.api.deleteAudio(id).then(unwrapIpc),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: mediaKeys.userAudio() });
    },
  });
};

export const useSubmitBugReport = () =>
  useMutation({
    mutationFn: (input) => window.api.submitBugReport(input).then(unwrapIpc),
  });
