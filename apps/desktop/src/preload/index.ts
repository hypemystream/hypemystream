import { ipcRenderer, contextBridge } from "electron";
import { IpcChannels } from "../shared/ipc-channels";

const api = {
  reportError: (report) => ipcRenderer.send(IpcChannels.REPORT_RENDERER_ERROR, report),
  getGames: () => ipcRenderer.invoke(IpcChannels.GET_GAMES),
  signUp: (input) => ipcRenderer.invoke(IpcChannels.AUTH_SIGNUP, input),
  login: (input) => ipcRenderer.invoke(IpcChannels.AUTH_LOGIN, input),
  logout: () => ipcRenderer.invoke(IpcChannels.AUTH_LOGOUT),
  getMe: () => ipcRenderer.invoke(IpcChannels.AUTH_GET_ME),
  getTiers: () => ipcRenderer.invoke(IpcChannels.AUTH_GET_TIERS),
  refreshLiveLocks: () => ipcRenderer.invoke(IpcChannels.LIVE_REFRESH_LOCKS),
  forgotPassword: (input) => ipcRenderer.invoke(IpcChannels.AUTH_FORGOT_PASSWORD, input),
  changePassword: (input) => ipcRenderer.invoke(IpcChannels.AUTH_CHANGE_PASSWORD, input),
  resetPassword: (input) => ipcRenderer.invoke(IpcChannels.AUTH_RESET_PASSWORD, input),
  onResetPasswordDeepLink: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on(IpcChannels.DEEP_LINK_RESET_PASSWORD, handler);
    return () => {
      ipcRenderer.removeListener(IpcChannels.DEEP_LINK_RESET_PASSWORD, handler);
    };
  },
  onImpersonateDeepLink: (callback) => {
    const handler = () => callback();
    ipcRenderer.on(IpcChannels.DEEP_LINK_IMPERSONATE, handler);
    return () => {
      ipcRenderer.removeListener(IpcChannels.DEEP_LINK_IMPERSONATE, handler);
    };
  },
  startCheckout: (input) => ipcRenderer.invoke(IpcChannels.PAYMENTS_START_CHECKOUT, input),
  getSubscription: () => ipcRenderer.invoke(IpcChannels.PAYMENTS_GET_SUBSCRIPTION),
  cancelSubscription: () => ipcRenderer.invoke(IpcChannels.PAYMENTS_CANCEL_SUBSCRIPTION),
  createBillingPortalSession: () => ipcRenderer.invoke(IpcChannels.PAYMENTS_BILLING_PORTAL),
  getPaymentHistory: () => ipcRenderer.invoke(IpcChannels.PAYMENTS_GET_HISTORY),
  getPriceQuote: () => ipcRenderer.invoke(IpcChannels.PAYMENTS_GET_QUOTE),
  onPaymentCompleteDeepLink: (callback) => {
    const handler = () => callback();
    ipcRenderer.on(IpcChannels.DEEP_LINK_PAYMENT_COMPLETE, handler);
    return () => {
      ipcRenderer.removeListener(IpcChannels.DEEP_LINK_PAYMENT_COMPLETE, handler);
    };
  },
  onPaymentCancelledDeepLink: (callback) => {
    const handler = () => callback();
    ipcRenderer.on(IpcChannels.DEEP_LINK_PAYMENT_CANCELLED, handler);
    return () => {
      ipcRenderer.removeListener(IpcChannels.DEEP_LINK_PAYMENT_CANCELLED, handler);
    };
  },
  setLiveHandle: (input) => ipcRenderer.invoke(IpcChannels.SET_LIVE_HANDLE, input),
  getLiveAvatar: () => ipcRenderer.invoke(IpcChannels.GET_LIVE_AVATAR),
  getMappings: (input) => ipcRenderer.invoke(IpcChannels.GET_MAPPINGS, input),
  updateMapping: (input) => ipcRenderer.invoke(IpcChannels.UPDATE_MAPPING, input),
  getGifts: (platform) => ipcRenderer.invoke(IpcChannels.GET_GIFTS, platform),
  // Unified game connection
  detectGameInstalls: (gameId) => ipcRenderer.invoke(IpcChannels.GAME_DETECT_INSTALLS, gameId),
  checkEngineHealth: (engine, port, gameId) =>
    ipcRenderer.invoke(IpcChannels.GAME_CHECK_ENGINE_HEALTH, engine, port, gameId),
  sendGameCommand: (input) => ipcRenderer.invoke(IpcChannels.GAME_SEND_COMMAND, input),
  gameModInit: (input) => ipcRenderer.invoke(IpcChannels.GAME_MOD_INIT, input),
  getGameStatus: (gameId) => ipcRenderer.invoke(IpcChannels.GAME_GET_STATUS, gameId),
  getGameCommands: (gameId) => ipcRenderer.invoke(IpcChannels.GAME_GET_COMMANDS, gameId),
  getModState: (input) => ipcRenderer.invoke(IpcChannels.GAME_DEBUG_MOD_STATE, input),
  // Generic engine-handler-dispatched setup (Unreal et al.), keyed by DB game id.
  checkGameSetup: (gameId) => ipcRenderer.invoke(IpcChannels.GAME_CHECK_SETUP, gameId),
  rescanGameInstalls: (gameId) => ipcRenderer.invoke(IpcChannels.GAME_RESCAN_INSTALLS, gameId),
  installGameDependencies: (gameId) => ipcRenderer.invoke(IpcChannels.GAME_INSTALL_DEPENDENCIES, gameId),
  installGameMod: (gameId) => ipcRenderer.invoke(IpcChannels.GAME_INSTALL_MOD, gameId),
  uninstallGameMod: (gameId) => ipcRenderer.invoke(IpcChannels.GAME_UNINSTALL_MOD, gameId),
  recoverGameConflicts: (gameId) => ipcRenderer.invoke(IpcChannels.GAME_RECOVER_CONFLICTS, gameId),
  cleanRepairGameMod: (gameId) => ipcRenderer.invoke(IpcChannels.GAME_CLEAN_REPAIR_MOD, gameId),
  rebuildIl2cppInterop: (gameId) => ipcRenderer.invoke(IpcChannels.GAME_REBUILD_IL2CPP_INTEROP, gameId),
  launchGame: (gameId) => ipcRenderer.invoke(IpcChannels.GAME_LAUNCH, gameId),
  openGameFolder: (gameId) => ipcRenderer.invoke(IpcChannels.GAME_OPEN_FOLDER, gameId),
  setGameInstallDir: (gameId, detectedPath) =>
    ipcRenderer.invoke(IpcChannels.GAME_SET_INSTALL_DIR, gameId, detectedPath),
  fetchGameDependencyLatest: (gameId) => ipcRenderer.invoke(IpcChannels.GAME_FETCH_DEPENDENCY_LATEST, gameId),
  simulateGift: (input) => ipcRenderer.invoke(IpcChannels.GAME_SIMULATE, input),
  // Remaining
  testGift: (input) => ipcRenderer.invoke(IpcChannels.TEST_GIFT, input),
  getTickets: () => ipcRenderer.invoke(IpcChannels.GET_TICKETS),
  getTicket: (ticketId) => ipcRenderer.invoke(IpcChannels.GET_TICKET, ticketId),
  createTicket: (input) => ipcRenderer.invoke(IpcChannels.CREATE_TICKET, input),
  addTicketMessage: (input) => ipcRenderer.invoke(IpcChannels.ADD_TICKET_MESSAGE, input),
  pickAndUploadTicketAttachment: (ticketId) =>
    ipcRenderer.invoke(IpcChannels.PICK_AND_UPLOAD_TICKET_ATTACHMENT, ticketId),
  pickTicketImages: (room) => ipcRenderer.invoke(IpcChannels.PICK_TICKET_IMAGES, room),
  uploadPickedTicketImage: (ticketId, token) =>
    ipcRenderer.invoke(IpcChannels.UPLOAD_PICKED_TICKET_IMAGE, ticketId, token),
  discardPickedTicketImages: (tokens) => ipcRenderer.invoke(IpcChannels.DISCARD_PICKED_TICKET_IMAGES, tokens),
  getTicketAttachmentUrl: (ticketId, attachmentId) =>
    ipcRenderer.invoke(IpcChannels.GET_TICKET_ATTACHMENT_URL, ticketId, attachmentId),
  getTicketUnread: () => ipcRenderer.invoke(IpcChannels.GET_TICKET_UNREAD),
  markTicketRead: (ticketId) => ipcRenderer.invoke(IpcChannels.MARK_TICKET_READ, ticketId),
  getUserGames: () => ipcRenderer.invoke(IpcChannels.GET_USER_GAMES),
  addUserGame: (gameId) => ipcRenderer.invoke(IpcChannels.ADD_USER_GAME, gameId),
  removeUserGame: (gameId) => ipcRenderer.invoke(IpcChannels.REMOVE_USER_GAME, gameId),
  reorderUserGames: (gameIds) => ipcRenderer.invoke(IpcChannels.REORDER_USER_GAMES, gameIds),
  getNews: () => ipcRenderer.invoke(IpcChannels.GET_NEWS),
  // Mod installer. Install-path detection is deliberately absent here: the renderer resolves an
  // install target through GAME_CHECK_SETUP (store-aware) rather than any per-store channel.
  getInjectionState: (gameId) => ipcRenderer.invoke(IpcChannels.GET_INJECTION_STATE, gameId),
  unblockMod: (input) => ipcRenderer.invoke(IpcChannels.UNBLOCK_MOD, input),
  openAntivirusExclusions: () => ipcRenderer.invoke(IpcChannels.OPEN_AV_EXCLUSIONS),
  getSmartAppControl: () => ipcRenderer.invoke(IpcChannels.GET_SMART_APP_CONTROL),
  openSmartAppControl: () => ipcRenderer.invoke(IpcChannels.OPEN_SMART_APP_CONTROL),
  hashSourceUrl: (url) => ipcRenderer.invoke(IpcChannels.HASH_SOURCE_URL, url),
  // Trigger mappings
  getTriggerMappings: (gameId) => ipcRenderer.invoke(IpcChannels.GET_TRIGGER_MAPPINGS, gameId),
  createTriggerMapping: (input) => ipcRenderer.invoke(IpcChannels.CREATE_TRIGGER_MAPPING, input),
  updateTriggerMapping: (input) => ipcRenderer.invoke(IpcChannels.UPDATE_TRIGGER_MAPPING, input),
  deleteTriggerMapping: (id) => ipcRenderer.invoke(IpcChannels.DELETE_TRIGGER_MAPPING, id),
  reorderTriggerMappings: (input) => ipcRenderer.invoke(IpcChannels.REORDER_TRIGGER_MAPPINGS, input),
  // Mapping share codes
  getMappingShare: (gameId) => ipcRenderer.invoke(IpcChannels.MAPPING_SHARE_GET, gameId),
  createMappingShare: (input) => ipcRenderer.invoke(IpcChannels.MAPPING_SHARE_CREATE, input),
  lookupMappingShare: (code) => ipcRenderer.invoke(IpcChannels.MAPPING_SHARE_LOOKUP, code),
  importMappingShare: (input) => ipcRenderer.invoke(IpcChannels.MAPPING_SHARE_IMPORT, input),
  // Keyboard engine
  cloneKeyboardDefaults: (gameId, platform) =>
    ipcRenderer.invoke(IpcChannels.KEYBOARD_CLONE_DEFAULTS, gameId, platform),
  testKeyboardCommand: (input) => ipcRenderer.invoke(IpcChannels.KEYBOARD_TEST, input),
  getKeyboardQueueStatus: () => ipcRenderer.invoke(IpcChannels.KEYBOARD_GET_QUEUE_STATUS),
  clearKeyboardQueue: (gameId) => ipcRenderer.invoke(IpcChannels.KEYBOARD_CLEAR_QUEUE, gameId ?? null),
  setKeyboardEnabled: (gameId, enabled) => ipcRenderer.invoke(IpcChannels.KEYBOARD_SET_ENABLED, { gameId, enabled }),
  setKeyboardUserGapMs: (gameId, gapMs) => ipcRenderer.invoke(IpcChannels.KEYBOARD_SET_USER_GAP_MS, { gameId, gapMs }),
  onKeyboardQueueStatus: (callback) => {
    const handler = (_event, status) => callback(status);
    ipcRenderer.on(IpcChannels.KEYBOARD_QUEUE_STATUS, handler);
    return () => {
      ipcRenderer.removeListener(IpcChannels.KEYBOARD_QUEUE_STATUS, handler);
    };
  },
  // Audio
  getUserAudio: () => ipcRenderer.invoke(IpcChannels.GET_USER_AUDIO),
  pickAndUploadAudio: () => ipcRenderer.invoke(IpcChannels.PICK_AND_UPLOAD_AUDIO),
  uploadAudioFile: (input) => ipcRenderer.invoke(IpcChannels.UPLOAD_AUDIO_FILE, input),
  deleteAudio: (id) => ipcRenderer.invoke(IpcChannels.DELETE_AUDIO, id),
  // Bug report
  submitBugReport: (input) => ipcRenderer.invoke(IpcChannels.SUBMIT_BUG_REPORT, input),
  getBugReportCategories: () => ipcRenderer.invoke(IpcChannels.GET_BUG_REPORT_CATEGORIES),
  collectDiagnostics: (games) => ipcRenderer.invoke(IpcChannels.COLLECT_DIAGNOSTICS, games),
  // Minecraft server management
  mcGetServerState: (gameId) => ipcRenderer.invoke(IpcChannels.MC_GET_SERVER_STATE, gameId),
  mcSetupNewServer: (input) => ipcRenderer.invoke(IpcChannels.MC_SETUP_NEW_SERVER, input),
  mcGetDefaultLocation: (gameName) => ipcRenderer.invoke(IpcChannels.MC_GET_DEFAULT_LOCATION, gameName),
  mcPickServerDir: () => ipcRenderer.invoke(IpcChannels.MC_PICK_SERVER_DIR),
  mcAcceptEula: (gameId) => ipcRenderer.invoke(IpcChannels.MC_ACCEPT_EULA, gameId),
  mcBrowseServer: (gameId) => ipcRenderer.invoke(IpcChannels.MC_BROWSE_SERVER, gameId),
  mcStartServer: (gameId) => ipcRenderer.invoke(IpcChannels.MC_START_SERVER, gameId),
  mcSwitchServer: (gameId) => ipcRenderer.invoke(IpcChannels.MC_SWITCH_SERVER, gameId),
  mcGetRunningServer: (excludeGameId) => ipcRenderer.invoke(IpcChannels.MC_GET_RUNNING_SERVER, excludeGameId),
  mcStopServer: (gameId) => ipcRenderer.invoke(IpcChannels.MC_STOP_SERVER, gameId),
  mcRestartServer: (gameId) => ipcRenderer.invoke(IpcChannels.MC_RESTART_SERVER, gameId),
  mcSendConsole: (input) => ipcRenderer.invoke(IpcChannels.MC_SEND_CONSOLE, input),
  mcInstallPlugin: (input) => ipcRenderer.invoke(IpcChannels.MC_INSTALL_PLUGIN, input),
  mcReinstallPlugin: (input) => ipcRenderer.invoke(IpcChannels.MC_REINSTALL_PLUGIN, input),
  mcUpdateConfig: (input) => ipcRenderer.invoke(IpcChannels.MC_UPDATE_CONFIG, input),
  mcUpdateServerConfig: (input) => ipcRenderer.invoke(IpcChannels.MC_UPDATE_CONFIG, input),
  mcRemoveServer: (input) => ipcRenderer.invoke(IpcChannels.MC_REMOVE_SERVER, input),
  mcDetectJava: () => ipcRenderer.invoke(IpcChannels.MC_DETECT_JAVA),
  mcInstallJava: () => ipcRenderer.invoke(IpcChannels.MC_INSTALL_JAVA),
  mcGetSetupPlan: (gameId) => ipcRenderer.invoke(IpcChannels.MC_GET_SETUP_PLAN, gameId),
  mcSetupV2: (input) => ipcRenderer.invoke(IpcChannels.MC_SETUP_V2, input),
  mcGetSetupProgress: (gameId) => ipcRenderer.invoke(IpcChannels.MC_GET_SETUP_PROGRESS, gameId),
  mcMigrateV2: (gameId) => ipcRenderer.invoke(IpcChannels.MC_MIGRATE_V2, gameId),
  mcOpenServerFolder: (gameId) => ipcRenderer.invoke(IpcChannels.MC_OPEN_SERVER_FOLDER, gameId),
  mcBackupWorld: (gameId) => ipcRenderer.invoke(IpcChannels.MC_BACKUP_WORLD, gameId),
  mcResetWorld: (gameId) => ipcRenderer.invoke(IpcChannels.MC_RESET_WORLD, gameId),
  mcReinstallMap: (gameId) => ipcRenderer.invoke(IpcChannels.MC_REINSTALL_MAP, gameId),
  mcDismissMapUpdate: (gameId) => ipcRenderer.invoke(IpcChannels.MC_DISMISS_MAP_UPDATE, gameId),
  onMcSetupProgress: (callback) => {
    const handler = (_event, progress) => callback(progress);
    ipcRenderer.on(IpcChannels.MC_SETUP_PROGRESS, handler);
    return () => {
      ipcRenderer.removeListener(IpcChannels.MC_SETUP_PROGRESS, handler);
    };
  },
  // Banner
  getBanner: () => ipcRenderer.invoke(IpcChannels.GET_BANNER),
  getAppStatus: () => ipcRenderer.invoke(IpcChannels.GET_APP_STATUS),
  // Changelogs
  getChangelogs: () => ipcRenderer.invoke(IpcChannels.GET_CHANGELOGS),
  // Jumpscare
  getJumpscareSettings: () => ipcRenderer.invoke(IpcChannels.GET_JUMPSCARE_SETTINGS),
  setJumpscareEnabled: (value) => ipcRenderer.invoke(IpcChannels.SET_JUMPSCARE_ENABLED, value),
  getJumpscareMappings: () => ipcRenderer.invoke(IpcChannels.GET_JUMPSCARE_MAPPINGS),
  createJumpscareMapping: (input) => ipcRenderer.invoke(IpcChannels.CREATE_JUMPSCARE_MAPPING, input),
  updateJumpscareMapping: (input) => ipcRenderer.invoke(IpcChannels.UPDATE_JUMPSCARE_MAPPING, input),
  deleteJumpscareMapping: (id) => ipcRenderer.invoke(IpcChannels.DELETE_JUMPSCARE_MAPPING, id),
  pickJumpscareMedia: () => ipcRenderer.invoke(IpcChannels.PICK_JUMPSCARE_MEDIA),
  testJumpscare: (data) => ipcRenderer.invoke(IpcChannels.JUMPSCARE_TEST, data),
  getJumpscareDisplayMode: () => ipcRenderer.invoke(IpcChannels.GET_JUMPSCARE_DISPLAY_MODE),
  setJumpscareDisplayMode: (mode) => ipcRenderer.invoke(IpcChannels.SET_JUMPSCARE_DISPLAY_MODE, mode),
  // App language
  getAppLanguage: () => ipcRenderer.invoke(IpcChannels.GET_APP_LANGUAGE),
  setAppLanguage: (language) => ipcRenderer.invoke(IpcChannels.SET_APP_LANGUAGE, language),
  getAudioOutput: () => ipcRenderer.invoke(IpcChannels.GET_AUDIO_OUTPUT),
  setAudioOutput: (deviceId, label) => ipcRenderer.invoke(IpcChannels.SET_AUDIO_OUTPUT, deviceId, label),
  onJumpscareShow: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on(IpcChannels.JUMPSCARE_SHOW, handler);
    return () => {
      ipcRenderer.removeListener(IpcChannels.JUMPSCARE_SHOW, handler);
    };
  },
  // Soundboard
  getSoundboardSettings: () => ipcRenderer.invoke(IpcChannels.GET_SOUNDBOARD_SETTINGS),
  setSoundboardEnabled: (value) => ipcRenderer.invoke(IpcChannels.SET_SOUNDBOARD_ENABLED, value),
  getSoundboardMappings: () => ipcRenderer.invoke(IpcChannels.GET_SOUNDBOARD_MAPPINGS),
  createSoundboardMapping: (input) => ipcRenderer.invoke(IpcChannels.CREATE_SOUNDBOARD_MAPPING, input),
  updateSoundboardMapping: (input) => ipcRenderer.invoke(IpcChannels.UPDATE_SOUNDBOARD_MAPPING, input),
  deleteSoundboardMapping: (id) => ipcRenderer.invoke(IpcChannels.DELETE_SOUNDBOARD_MAPPING, id),
  // TTS
  getTtsSettings: () => ipcRenderer.invoke(IpcChannels.GET_TTS_SETTINGS),
  setTtsEnabled: (value) => ipcRenderer.invoke(IpcChannels.SET_TTS_ENABLED, value),
  setTtsVoice: (value) => ipcRenderer.invoke(IpcChannels.SET_TTS_VOICE, value),
  setTtsLanguage: (value) => ipcRenderer.invoke(IpcChannels.SET_TTS_LANGUAGE, value),
  setTtsMinMessageLength: (value) => ipcRenderer.invoke(IpcChannels.SET_TTS_MIN_MESSAGE_LENGTH, value),
  setTtsVolume: (value) => ipcRenderer.invoke(IpcChannels.SET_TTS_VOLUME, value),
  setTtsAllowedUsers: (value, fanClubMinLevel) =>
    ipcRenderer.invoke(IpcChannels.SET_TTS_ALLOWED_USERS, value, fanClubMinLevel),
  setTtsUserCooldown: (value) => ipcRenderer.invoke(IpcChannels.SET_TTS_USER_COOLDOWN, value),
  setTtsMaxCommentLength: (value) => ipcRenderer.invoke(IpcChannels.SET_TTS_MAX_COMMENT_LENGTH, value),
  setTtsBlockLetterSpam: (value) => ipcRenderer.invoke(IpcChannels.SET_TTS_BLOCK_LETTER_SPAM, value),
  setTtsAllowModerators: (value) => ipcRenderer.invoke(IpcChannels.SET_TTS_ALLOW_MODERATORS, value),
  setTtsBlockMentions: (value) => ipcRenderer.invoke(IpcChannels.SET_TTS_BLOCK_MENTIONS, value),
  setTtsBlockedWords: (value) => ipcRenderer.invoke(IpcChannels.SET_TTS_BLOCKED_WORDS, value),
  setTtsRandomMode: (value) => ipcRenderer.invoke(IpcChannels.SET_TTS_RANDOM_MODE, value),
  setTtsPlaybackGap: (value) => ipcRenderer.invoke(IpcChannels.SET_TTS_PLAYBACK_GAP, value),
  setTtsRequirePrefix: (value) => ipcRenderer.invoke(IpcChannels.SET_TTS_REQUIRE_PREFIX, value),
  setTtsCommandPrefix: (value) => ipcRenderer.invoke(IpcChannels.SET_TTS_COMMAND_PREFIX, value),
  getTtsUserOverrides: () => ipcRenderer.invoke(IpcChannels.GET_TTS_USER_OVERRIDES),
  createTtsUserOverride: (input) => ipcRenderer.invoke(IpcChannels.CREATE_TTS_USER_OVERRIDE, input),
  updateTtsUserOverride: (input) => ipcRenderer.invoke(IpcChannels.UPDATE_TTS_USER_OVERRIDE, input),
  deleteTtsUserOverride: (id) => ipcRenderer.invoke(IpcChannels.DELETE_TTS_USER_OVERRIDE, id),
  previewTts: (input) => ipcRenderer.invoke(IpcChannels.TTS_PREVIEW, input),
  // Sound overlap (game-mapping playback policy)
  getSoundOverlapSettings: () => ipcRenderer.invoke(IpcChannels.GET_SOUND_OVERLAP_SETTINGS),
  setSoundOverlapSetting: (input) => ipcRenderer.invoke(IpcChannels.SET_SOUND_OVERLAP_SETTING, input),
  onTtsPlay: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on(IpcChannels.TTS_PLAY, handler);
    return () => {
      ipcRenderer.removeListener(IpcChannels.TTS_PLAY, handler);
    };
  },
  reportTtsPlaybackIssue: (issue) => ipcRenderer.send(IpcChannels.TTS_PLAYBACK_ISSUE, issue),
  // Outbound webhook mappings
  getWebhookMappingSettings: () => ipcRenderer.invoke(IpcChannels.GET_WEBHOOK_MAPPING_SETTINGS),
  setWebhookMappingEnabled: (value) => ipcRenderer.invoke(IpcChannels.SET_WEBHOOK_MAPPING_ENABLED, value),
  getWebhookMappings: () => ipcRenderer.invoke(IpcChannels.GET_WEBHOOK_MAPPINGS),
  createWebhookMapping: (input) => ipcRenderer.invoke(IpcChannels.CREATE_WEBHOOK_MAPPING, input),
  updateWebhookMapping: (input) => ipcRenderer.invoke(IpcChannels.UPDATE_WEBHOOK_MAPPING, input),
  deleteWebhookMapping: (id) => ipcRenderer.invoke(IpcChannels.DELETE_WEBHOOK_MAPPING, id),
  testWebhookMapping: (input) => ipcRenderer.invoke(IpcChannels.TEST_WEBHOOK_MAPPING, input),
  // Webhook profiles
  getWebhookProfiles: () => ipcRenderer.invoke(IpcChannels.GET_WEBHOOK_PROFILES),
  createWebhookProfile: (input) => ipcRenderer.invoke(IpcChannels.CREATE_WEBHOOK_PROFILE, input),
  updateWebhookProfile: (input) => ipcRenderer.invoke(IpcChannels.UPDATE_WEBHOOK_PROFILE, input),
  deleteWebhookProfile: (id) => ipcRenderer.invoke(IpcChannels.DELETE_WEBHOOK_PROFILE, id),
  setActiveWebhookProfile: (profileId) => ipcRenderer.invoke(IpcChannels.SET_ACTIVE_WEBHOOK_PROFILE, profileId),
  // Presence
  updatePresenceView: (view, gameId) => ipcRenderer.send(IpcChannels.PRESENCE_VIEW_UPDATE, view, gameId ?? null),
  // TikTok account region (manual override; null = Auto-detect)
  getTikTokRegion: () => ipcRenderer.invoke(IpcChannels.GET_TIKTOK_REGION),
  setTikTokRegion: (region) => ipcRenderer.invoke(IpcChannels.SET_TIKTOK_REGION, region),
  markGiftCatalogSeen: (runId) => ipcRenderer.invoke(IpcChannels.GIFT_CATALOG_SEEN, runId),
  getGiftNotice: (scope) => ipcRenderer.invoke(IpcChannels.GET_GIFT_NOTICE, scope),
  ackGiftNotice: (scope, runId) => ipcRenderer.invoke(IpcChannels.ACK_GIFT_NOTICE, scope, runId),
  // Twitch account connection (Device Code Flow)
  startTwitchAuth: () => ipcRenderer.invoke(IpcChannels.TWITCH_AUTH_START),
  getTwitchAuthStatus: () => ipcRenderer.invoke(IpcChannels.TWITCH_AUTH_STATUS),
  disconnectTwitchAuth: () => ipcRenderer.invoke(IpcChannels.TWITCH_AUTH_DISCONNECT),
  // Live (TikTok / YouTube)
  connectToLive: (input) => ipcRenderer.invoke(IpcChannels.LIVE_CONNECT, input),
  disconnectFromLive: () => ipcRenderer.invoke(IpcChannels.LIVE_DISCONNECT),
  getLiveStatus: () => ipcRenderer.invoke(IpcChannels.LIVE_GET_STATUS),
  switchLiveGame: (input) => ipcRenderer.invoke(IpcChannels.LIVE_SWITCH_GAME, input),
  onLiveStatus: (callback) => {
    const handler = (_event, status) => callback(status);
    ipcRenderer.on(IpcChannels.LIVE_STATUS, handler);
    return () => {
      ipcRenderer.removeListener(IpcChannels.LIVE_STATUS, handler);
    };
  },
  onLivePlayAudio: (callback) => {
    const handler = (_event, url) => callback(url);
    ipcRenderer.on(IpcChannels.LIVE_PLAY_AUDIO, handler);
    return () => {
      ipcRenderer.removeListener(IpcChannels.LIVE_PLAY_AUDIO, handler);
    };
  },
  onLiveEventLog: (callback) => {
    const handler = (_event, entry) => callback(entry);
    ipcRenderer.on(IpcChannels.LIVE_EVENT_LOG, handler);
    return () => {
      ipcRenderer.removeListener(IpcChannels.LIVE_EVENT_LOG, handler);
    };
  },
  getLiveStats: () => ipcRenderer.invoke(IpcChannels.LIVE_GET_STATS),
  onLiveStats: (callback) => {
    const handler = (_event, stats) => callback(stats);
    ipcRenderer.on(IpcChannels.LIVE_STATS, handler);
    return () => {
      ipcRenderer.removeListener(IpcChannels.LIVE_STATS, handler);
    };
  },
  getNicknameSettings: () => ipcRenderer.invoke(IpcChannels.LIVE_GET_NICKNAME_SETTINGS),
  setNormalizeNicknames: (value) => ipcRenderer.invoke(IpcChannels.LIVE_SET_NORMALIZE_NICKNAMES, value),
  setStripEmoji: (value) => ipcRenderer.invoke(IpcChannels.LIVE_SET_STRIP_EMOJI, value),
  getTikTokLiveSettings: () => ipcRenderer.invoke(IpcChannels.LIVE_GET_TIKTOK_SETTINGS),
  setTikTokSignKey: (key) => ipcRenderer.invoke(IpcChannels.LIVE_SET_TIKTOK_SIGN_KEY, key),
  setTikTokLiveSimulation: (value) => ipcRenderer.invoke(IpcChannels.LIVE_SET_TIKTOK_SIMULATION, value),
  injectTestLiveEvent: (input) => ipcRenderer.invoke(IpcChannels.LIVE_INJECT_TEST_EVENT, input),
  // Roblox link codes
  getRobloxLinkCode: (gameId) => ipcRenderer.invoke(IpcChannels.ROBLOX_GET_LINK_CODE, gameId),
  resetRobloxLinkCode: (gameId) => ipcRenderer.invoke(IpcChannels.ROBLOX_RESET_LINK_CODE, gameId),
  checkRobloxHeartbeat: (gameId) => ipcRenderer.invoke(IpcChannels.ROBLOX_CHECK_HEARTBEAT, gameId),
  // Minecraft remote games
  mcRemoteGetLink: () => ipcRenderer.invoke(IpcChannels.MC_REMOTE_GET_LINK),
  mcRemoteEnsureLink: (gameId) => ipcRenderer.invoke(IpcChannels.MC_REMOTE_ENSURE_LINK, gameId),
  mcRemoteResetLink: (gameId) => ipcRenderer.invoke(IpcChannels.MC_REMOTE_RESET_LINK, gameId),
  // Webhook watcher
  startWebhookWatch: (input) => ipcRenderer.invoke(IpcChannels.WEBHOOK_WATCH_START, input),
  stopWebhookWatch: (gameId) => ipcRenderer.invoke(IpcChannels.WEBHOOK_WATCH_STOP, gameId),
  onWebhookStatus: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on(IpcChannels.WEBHOOK_STATUS, handler);
    return () => {
      ipcRenderer.removeListener(IpcChannels.WEBHOOK_STATUS, handler);
    };
  },
  onInternalGameState: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on(IpcChannels.INTERNAL_GAME_STATE, handler);
    return () => {
      ipcRenderer.removeListener(IpcChannels.INTERNAL_GAME_STATE, handler);
    };
  },
  // Overlays
  getOverlaySettings: () => ipcRenderer.invoke(IpcChannels.GET_OVERLAY_SETTINGS),
  setOverlayEnabled: (value) => ipcRenderer.invoke(IpcChannels.SET_OVERLAY_ENABLED, value),
  setOverlayFollowerAlertEnabled: (value) => ipcRenderer.invoke(IpcChannels.SET_OVERLAY_FOLLOWER_ALERT_ENABLED, value),
  getOverlays: () => ipcRenderer.invoke(IpcChannels.GET_OVERLAYS),
  createOverlay: (input) => ipcRenderer.invoke(IpcChannels.CREATE_OVERLAY, input),
  updateOverlay: (input) => ipcRenderer.invoke(IpcChannels.UPDATE_OVERLAY, input),
  deleteOverlay: (id) => ipcRenderer.invoke(IpcChannels.DELETE_OVERLAY, id),
  getOverlayObsUrl: (overlayId) => ipcRenderer.invoke(IpcChannels.GET_OVERLAY_OBS_URL, overlayId),
  rotateOverlaySecret: (overlayId) => ipcRenderer.invoke(IpcChannels.ROTATE_OVERLAY_SECRET, overlayId),
  testOverlayFollowerAlert: (elementId) => ipcRenderer.invoke(IpcChannels.TEST_OVERLAY_FOLLOWER_ALERT, elementId),
  getBannerOverlay: () => ipcRenderer.invoke(IpcChannels.GET_BANNER_OVERLAY),
  getBannerOverlayObsUrl: (bannerOverlayId) =>
    ipcRenderer.invoke(IpcChannels.GET_BANNER_OVERLAY_OBS_URL, bannerOverlayId),
  rotateBannerOverlaySecret: (bannerOverlayId) =>
    ipcRenderer.invoke(IpcChannels.ROTATE_BANNER_OVERLAY_SECRET, bannerOverlayId),
  getBannerOverlayGameState: (input) => ipcRenderer.invoke(IpcChannels.GET_BANNER_OVERLAY_GAME_STATE, input),
  updateBannerOverlayStyle: (input) => ipcRenderer.invoke(IpcChannels.UPDATE_BANNER_OVERLAY_STYLE, input),
  updateBannerOverlayGameSettings: (input) =>
    ipcRenderer.invoke(IpcChannels.UPDATE_BANNER_OVERLAY_GAME_SETTINGS, input),
  updateBannerOverlayMappingOverride: (input) =>
    ipcRenderer.invoke(IpcChannels.UPDATE_BANNER_OVERLAY_MAPPING_OVERRIDE, input),
  setBannerOverlayActiveGame: (input) => ipcRenderer.invoke(IpcChannels.SET_BANNER_OVERLAY_ACTIVE_GAME, input),
  uploadBannerOverlayCardArt: (input) => ipcRenderer.invoke(IpcChannels.UPLOAD_BANNER_OVERLAY_CARD_ART, input),
  revertBannerOverlayCardArt: (input) => ipcRenderer.invoke(IpcChannels.REVERT_BANNER_OVERLAY_CARD_ART, input),
  // Lucky Wheel + Lucky Cards
  getLuckyWidgets: () => ipcRenderer.invoke(IpcChannels.LUCKY_GET_WIDGETS),
  updateLuckyWidget: (input) => ipcRenderer.invoke(IpcChannels.LUCKY_UPDATE_WIDGET, input),
  regenerateLuckyUrl: (input) => ipcRenderer.invoke(IpcChannels.LUCKY_REGENERATE_URL, input),
  getLuckyProfiles: (input) => ipcRenderer.invoke(IpcChannels.LUCKY_GET_PROFILES, input),
  getLuckyProfile: (input) => ipcRenderer.invoke(IpcChannels.LUCKY_GET_PROFILE, input),
  saveLuckyProfile: (input) => ipcRenderer.invoke(IpcChannels.LUCKY_SAVE_PROFILE, input),
  deleteLuckyProfile: (input) => ipcRenderer.invoke(IpcChannels.LUCKY_DELETE_PROFILE, input),
  getLuckyTriggers: (input) => ipcRenderer.invoke(IpcChannels.LUCKY_GET_TRIGGERS, input),
  createLuckyTrigger: (input) => ipcRenderer.invoke(IpcChannels.LUCKY_CREATE_TRIGGER, input),
  updateLuckyTrigger: (input) => ipcRenderer.invoke(IpcChannels.LUCKY_UPDATE_TRIGGER, input),
  deleteLuckyTrigger: (input) => ipcRenderer.invoke(IpcChannels.LUCKY_DELETE_TRIGGER, input),
  luckyPlayNow: (input) => ipcRenderer.invoke(IpcChannels.LUCKY_PLAY_NOW, input),
  luckySkipCurrent: (input) => ipcRenderer.invoke(IpcChannels.LUCKY_SKIP_CURRENT, input),
  luckyClearQueue: (input) => ipcRenderer.invoke(IpcChannels.LUCKY_CLEAR_QUEUE, input),
  luckyResume: (input) => ipcRenderer.invoke(IpcChannels.LUCKY_RESUME, input),
  getLuckyQueueState: (input) => ipcRenderer.invoke(IpcChannels.LUCKY_GET_QUEUE_STATE, input),
  onLuckyQueueState: (callback) => {
    const handler = (_event, state) => callback(state);
    ipcRenderer.on(IpcChannels.LUCKY_QUEUE_STATE, handler);
    return () => {
      ipcRenderer.removeListener(IpcChannels.LUCKY_QUEUE_STATE, handler);
    };
  },
  onLuckyNotice: (callback) => {
    const handler = (_event, notice) => callback(notice);
    ipcRenderer.on(IpcChannels.LUCKY_NOTICE, handler);
    return () => {
      ipcRenderer.removeListener(IpcChannels.LUCKY_NOTICE, handler);
    };
  },
  onLuckyManualPlay: (callback) => {
    const handler = (_event, push) => callback(push);
    ipcRenderer.on(IpcChannels.LUCKY_MANUAL_PLAY, handler);
    return () => {
      ipcRenderer.removeListener(IpcChannels.LUCKY_MANUAL_PLAY, handler);
    };
  },
  // Overlays v2 (the Quiet Launcher's Overlays)
  getStreamOverlays: () => ipcRenderer.invoke(IpcChannels.STREAM_OVERLAYS_LIST),
  createStreamOverlay: (input) => ipcRenderer.invoke(IpcChannels.STREAM_OVERLAYS_CREATE, input),
  updateStreamOverlay: (input) => ipcRenderer.invoke(IpcChannels.STREAM_OVERLAYS_UPDATE, input),
  deleteStreamOverlay: (input) => ipcRenderer.invoke(IpcChannels.STREAM_OVERLAYS_DELETE, input),
  duplicateStreamOverlay: (input) => ipcRenderer.invoke(IpcChannels.STREAM_OVERLAYS_DUPLICATE, input),
  saveStreamOverlayGame: (input) => ipcRenderer.invoke(IpcChannels.STREAM_OVERLAYS_SAVE_GAME, input),
  deleteStreamOverlayGame: (input) => ipcRenderer.invoke(IpcChannels.STREAM_OVERLAYS_DELETE_GAME, input),
  getStreamOverlayUrl: (input) => ipcRenderer.invoke(IpcChannels.STREAM_OVERLAYS_GET_URL, input),
  regenerateStreamOverlayUrl: (input) => ipcRenderer.invoke(IpcChannels.STREAM_OVERLAYS_REGENERATE_URL, input),
  getStreamOverlaysLive: () => ipcRenderer.invoke(IpcChannels.STREAM_OVERLAYS_GET_LIVE),
  setStreamOverlaysOfflineGame: (input) => ipcRenderer.invoke(IpcChannels.STREAM_OVERLAYS_SET_OFFLINE_GAME, input),
  onStreamOverlaysLive: (callback) => {
    const handler = (_event, snapshot) => callback(snapshot);
    ipcRenderer.on(IpcChannels.STREAM_OVERLAYS_LIVE, handler);
    return () => {
      ipcRenderer.removeListener(IpcChannels.STREAM_OVERLAYS_LIVE, handler);
    };
  },
  // Mute Wheel
  getMuteWheel: () => ipcRenderer.invoke(IpcChannels.MUTE_WHEEL_GET),
  updateMuteWheel: (input) => ipcRenderer.invoke(IpcChannels.MUTE_WHEEL_UPDATE, input),
  regenerateMuteWheelUrl: () => ipcRenderer.invoke(IpcChannels.MUTE_WHEEL_REGENERATE_URL),
  getMuteWheelState: () => ipcRenderer.invoke(IpcChannels.MUTE_WHEEL_GET_STATE),
  onMuteWheelState: (callback) => {
    const handler = (_event, state) => callback(state);
    ipcRenderer.on(IpcChannels.MUTE_WHEEL_STATE, handler);
    return () => {
      ipcRenderer.removeListener(IpcChannels.MUTE_WHEEL_STATE, handler);
    };
  },
  muteWheelControl: (input) => ipcRenderer.invoke(IpcChannels.MUTE_WHEEL_CONTROL, input),
  muteWheelTestFrame: (frame) => ipcRenderer.invoke(IpcChannels.MUTE_WHEEL_TEST_FRAME, frame),
  onMuteWheelFrame: (callback) => {
    const handler = (_event, frame) => callback(frame);
    ipcRenderer.on(IpcChannels.MUTE_WHEEL_FRAME, handler);
    return () => {
      ipcRenderer.removeListener(IpcChannels.MUTE_WHEEL_FRAME, handler);
    };
  },
  pickImage: (bucket) => ipcRenderer.invoke(IpcChannels.PICK_IMAGE, bucket ?? "media"),
  deleteImage: (url) => ipcRenderer.invoke(IpcChannels.DELETE_IMAGE, url),
  // Feature flags
  getFeatureFlags: () => ipcRenderer.invoke(IpcChannels.FEATURE_FLAGS_GET),
  onFeatureFlagsChanged: (callback) => {
    const handler = (_event, snapshot) => callback(snapshot);
    ipcRenderer.on(IpcChannels.FEATURE_FLAGS_CHANGED, handler);
    return () => {
      ipcRenderer.removeListener(IpcChannels.FEATURE_FLAGS_CHANGED, handler);
    };
  },
  onSessionExpired: (callback) => {
    const handler = () => callback();
    ipcRenderer.on(IpcChannels.AUTH_SESSION_EXPIRED, handler);
    return () => {
      ipcRenderer.removeListener(IpcChannels.AUTH_SESSION_EXPIRED, handler);
    };
  },
  getConnectionStatus: () => ipcRenderer.invoke(IpcChannels.CONNECTION_STATUS_GET),
  onConnectionStatus: (callback) => {
    const handler = (_event, status) => callback(status);
    ipcRenderer.on(IpcChannels.CONNECTION_STATUS_CHANGED, handler);
    return () => {
      ipcRenderer.removeListener(IpcChannels.CONNECTION_STATUS_CHANGED, handler);
    };
  },
  retryConnection: () => ipcRenderer.invoke(IpcChannels.CONNECTION_RETRY),
  // App info
  getAppVersion: () => ipcRenderer.invoke(IpcChannels.GET_APP_VERSION),
  getApiBaseUrl: () => ipcRenderer.invoke(IpcChannels.GET_API_BASE_URL),
  openUrl: (url) => ipcRenderer.invoke(IpcChannels.OPEN_URL, url),
  clearCache: () => ipcRenderer.invoke(IpcChannels.CLEAR_CACHE),
  copyText: (text) => ipcRenderer.invoke(IpcChannels.COPY_TEXT, text),
  quitApp: () => ipcRenderer.send(IpcChannels.QUIT_APP),
  // Auto-update
  onAutoUpdateAvailable: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on(IpcChannels.AUTO_UPDATE_AVAILABLE, handler);
    return () => {
      ipcRenderer.removeListener(IpcChannels.AUTO_UPDATE_AVAILABLE, handler);
    };
  },
  onAutoUpdateDownloaded: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on(IpcChannels.AUTO_UPDATE_DOWNLOADED, handler);
    return () => {
      ipcRenderer.removeListener(IpcChannels.AUTO_UPDATE_DOWNLOADED, handler);
    };
  },
  onAutoUpdateError: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on(IpcChannels.AUTO_UPDATE_ERROR, handler);
    return () => {
      ipcRenderer.removeListener(IpcChannels.AUTO_UPDATE_ERROR, handler);
    };
  },
  onAutoUpdateChecking: (callback) => {
    const handler = (_event) => callback();
    ipcRenderer.on(IpcChannels.AUTO_UPDATE_CHECKING, handler);
    return () => {
      ipcRenderer.removeListener(IpcChannels.AUTO_UPDATE_CHECKING, handler);
    };
  },
  onAutoUpdateProgress: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on(IpcChannels.AUTO_UPDATE_PROGRESS, handler);
    return () => {
      ipcRenderer.removeListener(IpcChannels.AUTO_UPDATE_PROGRESS, handler);
    };
  },
  onAutoUpdateNotAvailable: (callback) => {
    const handler = (_event) => callback();
    ipcRenderer.on(IpcChannels.AUTO_UPDATE_NOT_AVAILABLE, handler);
    return () => {
      ipcRenderer.removeListener(IpcChannels.AUTO_UPDATE_NOT_AVAILABLE, handler);
    };
  },
  installUpdate: () => ipcRenderer.invoke(IpcChannels.AUTO_UPDATE_INSTALL),
  getAutoUpdateStatus: () => ipcRenderer.invoke(IpcChannels.AUTO_UPDATE_GET_STATUS),
  checkForUpdates: () => ipcRenderer.invoke(IpcChannels.AUTO_UPDATE_CHECK),
};
let exposedApi = api;
contextBridge.exposeInMainWorld("api", exposedApi);
