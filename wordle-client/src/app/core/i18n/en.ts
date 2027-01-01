export interface TranslationDictionary {
  app: {
    title: string;
    daily: string;
    practice: string;
    letters: string;
    letterShort: string;
    newWord: string;
    hardModeBadge: string;
    enterKey: string;
  };
  header: {
    adminPanel: string;
    adminLabel: string;
    multiplayerDuel: string;
    duelLabel: string;
    howToPlay: string;
    statistics: string;
    globalSettings: string;
    settingsAria: string;
    profileTitle: string;
    logOut: string;
    logIn: string;
    signUp: string;
    switchLanguage: string;
  };
  settings: {
    title: string;
    close: string;
    languageTitle: string;
    languageDesc: string;
    wordLengthTitle: string;
    wordLengthDesc: string;
    hardModeTitle: string;
    hardModeLockedDesc: string;
    hardModeDesc: string;
    lightThemeTitle: string;
    lightThemeDesc: string;
    highContrastTitle: string;
    highContrastDesc: string;
    done: string;
  };
  howToPlay: {
    title: string;
    introPrefix: string;
    introTries: string;
    rule1Prefix: string;
    rule1Range: string;
    rule1Suffix: string;
    rule2: string;
    rule3Daily: string;
    rule3Mid: string;
    rule3Practice: string;
    rule3Suffix: string;
    rule4HardMode: string;
    rule4Suffix: string;
    examplesTitle: string;
    example1Word: string;
    example1Letter: string;
    example1Desc: string;
    example2Word: string;
    example2Letter: string;
    example2Desc: string;
    example3Word: string;
    example3Letter: string;
    example3Desc: string;
  };
  stats: {
    title: string;
    tabsAria: string;
    loading: string;
    played: string;
    winPct: string;
    currentStreak: string;
    maxStreak: string;
    guessDistribution: string;
    nextWordle: string;
    copied: string;
    share: string;
  };
  board: {
    gameModeAria: string;
    lengthSelectorAria: string;
    playLengthTitle: string;
    hardModeActiveTitle: string;
    notEnoughLetters: string;
    notInWordList: string;
    gameOver: string;
    gameOverReveal: string;
    alreadySolvedToday: string;
    solvedPractice: string;
    playAnotherPractice: string;
    unableToStartPractice: string;
    startingPractice: string;
    guestBannerPrefix: string;
    guestBannerOr: string;
    guestBannerSuffix: string;
    failedLoadChallenge: string;
    failedLoadPractice: string;
    failedSubmitGuess: string;
    winMessages: [string, string, string, string, string, string];
  };
  auth: {
    loginTitle: string;
    loginSubtitle: string;
    registerTitle: string;
    registerSubtitle: string;
    usernameLabel: string;
    usernamePlaceholder: string;
    usernameChoosePlaceholder: string;
    usernameMinError: string;
    usernamePatternError: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    passwordCreatePlaceholder: string;
    passwordMinError: string;
    confirmPasswordLabel: string;
    confirmPasswordPlaceholder: string;
    passwordsMismatch: string;
    loggingIn: string;
    logInBtn: string;
    creatingAccount: string;
    signUpBtn: string;
    noAccount: string;
    createAccountLink: string;
    haveAccount: string;
    logInLink: string;
    backToGame: string;
    loginFailed: string;
    registerFailed: string;
  };
  profile: {
    defaultPlayer: string;
    played: string;
    won: string;
    bestActiveStreak: string;
    maxStreak: string;
    statsByLengthTitle: string;
    lengthPlayed: string;
    lengthWinPct: string;
    lengthStreak: string;
    lengthBest: string;
    changeUsernameTitle: string;
    newUsernamePlaceholder: string;
    saving: string;
    updateUsernameBtn: string;
    usernameUpdated: string;
    usernameUpdateFailed: string;
    changePasswordTitle: string;
    currentPasswordLabel: string;
    currentPasswordPlaceholder: string;
    currentPasswordRequired: string;
    newPasswordLabel: string;
    newPasswordPlaceholder: string;
    confirmNewPasswordLabel: string;
    confirmNewPasswordPlaceholder: string;
    updating: string;
    updatePasswordBtn: string;
    passwordUpdated: string;
    passwordUpdateFailed: string;
    dangerZoneTitle: string;
    dangerZoneDesc: string;
    confirmPasswordLabel: string;
    deletePasswordPlaceholder: string;
    deleting: string;
    deleteAccountBtn: string;
    deleteAccountFailed: string;
    backToWordle: string;
    logOut: string;
  };
  multiplayer: {
    heroTitle: string;
    heroDesc: string;
    createRoomTitle: string;
    createRoomDesc: string;
    creatingRoom: string;
    createMatchBtn: string;
    joinByCodeTitle: string;
    joinByCodeDesc: string;
    codePlaceholder: string;
    joining: string;
    joinMatchBtn: string;
    backToSingleplayer: string;
    failedCreateRoom: string;
    failedJoinRoom: string;
    loadingRoom: string;
    roomLabel: string;
    lettersTag: string;
    linkCopied: string;
    copyInvite: string;
    cancelRoom: string;
    forfeit: string;
    waitingTitle: string;
    waitingDescPrefix: string;
    waitingDescSuffix: string;
    secretWordLabel: string;
    rematch: string;
    lobby: string;
    you: string;
    opponentDefault: string;
    roomUnavailable: string;
    backToLobby: string;
    inviteCopiedToast: string;
    roomCodeCopiedToast: string;
    opponentJoinedToast: string;
    matchEndedToast: string;
    rematchCreatedToast: string;
    youWon: string;
    drawResult: string;
    opponentWon: string;
    matchFinished: string;
    failedLoadRoom: string;
    failedForfeit: string;
    failedRematch: string;
    hardModeToggle: string;
    reconnectedToast: string;
    tabHistory: string;
    tabLeaderboard: string;
    loadingHistory: string;
    noHistory: string;
    colOpponent: string;
    colResult: string;
    colWord: string;
    colMode: string;
    colAttempts: string;
    resultWon: string;
    resultLost: string;
    resultDraw: string;
    resultCancelled: string;
    loadingLeaderboard: string;
    noLeaderboard: string;
    colRank: string;
    colPlayer: string;
    colWins: string;
    colDraws: string;
    colLosses: string;
    colWinRate: string;
  };
  notFound: {
    title: string;
    subtitle: string;
    backToWordle: string;
  };
  admin: {
    title: string;
    subtitle: string;
    refresh: string;
    languageLabel: string;
    tabOverview: string;
    tabUsers: string;
    tabDictionary: string;
    tabChallenges: string;
    tabMatches: string;
    loadingMetrics: string;
    activeUsers: string;
    totalUsersSub: string;
    adminsLabel: string;
    adminsSub: string;
    dictionaryWords: string;
    dictionaryWordsSub: string;
    gamesAndMatches: string;
    gamesAndMatchesSub: string;
    breakdownTitle: string;
    colLength: string;
    colTotalWords: string;
    colActiveWords: string;
    colAnswerCandidates: string;
    lettersCount: string;
    searchUsernamePlaceholder: string;
    includeDeleted: string;
    search: string;
    loadingUsers: string;
    colId: string;
    colUsername: string;
    colRole: string;
    colPlayedWonStreak: string;
    colStatus: string;
    colActions: string;
    statusDeleted: string;
    statusActive: string;
    statusInactive: string;
    demote: string;
    makeAdmin: string;
    delete: string;
    restore: string;
    noUsersFound: string;
    pageOfUsers: string;
    prev: string;
    next: string;
    addNewWord: string;
    wordPlaceholder: string;
    activeCheckbox: string;
    candidateCheckbox: string;
    addWordBtn: string;
    filterWordPlaceholder: string;
    allLengths: string;
    allStatuses: string;
    activeOnly: string;
    inactiveOnly: string;
    allWordTypes: string;
    answerCandidatesOnly: string;
    filter: string;
    loadingWords: string;
    colWord: string;
    colActive: string;
    colAnswerCandidate: string;
    candidate: string;
    guessOnly: string;
    noWordsFound: string;
    pageOfWords: string;
    challengeDateTitle: string;
    load: string;
    generateMissing: string;
    overrideWordPlaceholder: string;
    setChallenge: string;
    loadingChallenges: string;
    colTargetWord: string;
    colAttempts: string;
    colSolved: string;
    colSolveRate: string;
    edit: string;
    noChallengesForDate: string;
    statusWaiting: string;
    statusInProgress: string;
    statusFinished: string;
    statusCancelled: string;
    loadingMatches: string;
    colRoom: string;
    colHost: string;
    colGuest: string;
    colCreatedUtc: string;
    cancelMatch: string;
    noMatchesFound: string;
    pageOfMatches: string;
    msgRoleUpdated: string;
    msgUserDeleted: string;
    msgUserRestored: string;
    msgWordAdded: string;
    msgWordUpdated: string;
    msgWordDeleted: string;
    msgChallengeSet: string;
    msgChallengesGenerated: string;
    msgMatchCancelled: string;
    errLoadDashboard: string;
    errLoadUsers: string;
    errUpdateRole: string;
    errDeleteUser: string;
    errRestoreUser: string;
    errLoadWords: string;
    errAddWord: string;
    errUpdateWord: string;
    errDeleteWord: string;
    errLoadChallenges: string;
    errSetChallenge: string;
    errGenerateChallenges: string;
    errLoadMatches: string;
    errCancelMatch: string;
    errWordLength: string;
    errOverrideLength: string;
    confirmTitle: string;
    confirmCancel: string;
    confirmProceed: string;
    confirmDeleteUser: string;
    confirmDeleteWord: string;
    confirmCancelMatch: string;
  };
  errorCodes: Record<string, string>;
}

export const EN_TRANSLATIONS: TranslationDictionary = {
  app: {
    title: 'WORDLE',
    daily: 'Daily',
    practice: 'Practice',
    letters: 'Letters:',
    letterShort: 'L',
    newWord: 'New Word',
    hardModeBadge: 'HARD',
    enterKey: 'ENTER',
  },
  header: {
    adminPanel: 'Admin Panel',
    adminLabel: 'Admin',
    multiplayerDuel: 'Multiplayer Duel',
    duelLabel: 'Duel',
    howToPlay: 'How To Play',
    statistics: 'Statistics',
    globalSettings: 'Global Settings',
    settingsAria: 'Settings',
    profileTitle: 'Go to Profile Settings',
    logOut: 'Log Out',
    logIn: 'Log In',
    signUp: 'Sign Up',
    switchLanguage: 'Switch Language (EN / BG)',
  },
  settings: {
    title: 'Game Settings',
    close: 'Close',
    languageTitle: 'Language',
    languageDesc: 'Switches both the interface and the word dictionary (English / Bulgarian).',
    wordLengthTitle: 'Word Length',
    wordLengthDesc:
      'Choose the length of words to guess (3 to 8 letters). Each length tracks its own daily challenge and streak!',
    hardModeTitle: 'Hard Mode',
    hardModeLockedDesc: 'Hard Mode can only be toggled before starting a round.',
    hardModeDesc: 'Any revealed hints must be used in subsequent guesses.',
    lightThemeTitle: 'Light Theme',
    lightThemeDesc: 'Switch between dark and light appearance.',
    highContrastTitle: 'High Contrast Mode',
    highContrastDesc: 'For improved color vision (orange and blue tiles).',
    done: 'Done',
  },
  howToPlay: {
    title: 'How To Play',
    introPrefix: 'Guess the secret word in',
    introTries: '6 tries',
    rule1Prefix: 'Each guess must be a valid word matching the selected length (',
    rule1Range: '3 to 8 letters',
    rule1Suffix: ').',
    rule2: 'The color of the tiles changes after each guess to show how close your guess was.',
    rule3Daily: 'Daily',
    rule3Mid: ' gives one shared challenge per day for each length; ',
    rule3Practice: 'Practice',
    rule3Suffix: ' gives unlimited random words.',
    rule4HardMode: 'Hard Mode',
    rule4Suffix: ' requires every revealed clue to be reused in subsequent guesses.',
    examplesTitle: 'Examples',
    example1Word: 'WEARY',
    example1Letter: 'W',
    example1Desc: 'is in the word and in the correct spot.',
    example2Word: 'PILLS',
    example2Letter: 'I',
    example2Desc: 'is in the word but in the wrong spot.',
    example3Word: 'VAGUE',
    example3Letter: 'U',
    example3Desc: 'is not in the word in any spot.',
  },
  stats: {
    title: 'Statistics',
    tabsAria: 'Stats by word length',
    loading: 'Loading statistics...',
    played: 'Played',
    winPct: 'Win %',
    currentStreak: 'Current Streak',
    maxStreak: 'Max Streak',
    guessDistribution: 'Guess Distribution ({{length}} Letters)',
    nextWordle: 'Next Wordle',
    copied: '✓ Copied!',
    share: 'Share 📤',
  },
  board: {
    gameModeAria: 'Game Mode',
    lengthSelectorAria: 'Word Length Selector',
    playLengthTitle: 'Play {{length}}-letter words',
    hardModeActiveTitle: 'Hard Mode Active',
    notEnoughLetters: 'Not enough letters',
    notInWordList: 'Not in word list',
    gameOver: 'Game Over!',
    gameOverReveal: 'Game Over! The word was {{word}}',
    alreadySolvedToday: 'You already solved today’s challenge! 🏆',
    solvedPractice: 'Solved! 🏆',
    playAnotherPractice: 'Play Another {{length}}-Letter Word →',
    unableToStartPractice: 'Unable to start practice game',
    startingPractice: 'Starting practice session...',
    guestBannerPrefix: 'Playing as guest ({{length}}L).',
    guestBannerOr: 'or',
    guestBannerSuffix: 'to sync streaks & stats across devices.',
    failedLoadChallenge: 'Failed to load challenge.',
    failedLoadPractice: 'Failed to load practice game.',
    failedSubmitGuess: 'Error submitting guess.',
    winMessages: ['Genius! 🎯', 'Magnificent! 🌟', 'Impressive! 🔥', 'Splendid! 👏', 'Great! 🎉', 'Phew! 😅'],
  },
  auth: {
    loginTitle: 'Welcome Back',
    loginSubtitle: 'Log in to track your Wordle streaks and stats',
    registerTitle: 'Create Account',
    registerSubtitle: 'Join to compete, save streaks, and view statistics',
    usernameLabel: 'Username',
    usernamePlaceholder: 'Enter username',
    usernameChoosePlaceholder: 'Choose a username',
    usernameMinError: 'Username must be at least 3 characters.',
    usernamePatternError:
      'Username must be 3–30 characters (letters, numbers, dots, hyphens, underscores).',
    passwordLabel: 'Password',
    passwordPlaceholder: 'Enter password',
    passwordCreatePlaceholder: 'Create a password',
    passwordMinError: 'Password must be at least 6 characters.',
    confirmPasswordLabel: 'Confirm Password',
    confirmPasswordPlaceholder: 'Repeat your password',
    passwordsMismatch: 'Passwords do not match.',
    loggingIn: 'Logging in...',
    logInBtn: 'Log In',
    creatingAccount: 'Creating account...',
    signUpBtn: 'Sign Up',
    noAccount: "Don't have an account?",
    createAccountLink: 'Create an account',
    haveAccount: 'Already have an account?',
    logInLink: 'Log in',
    backToGame: '← Back to Game',
    loginFailed: 'Login failed. Please check your credentials.',
    registerFailed: 'Registration failed. Username may already be taken.',
  },
  profile: {
    defaultPlayer: 'Player',
    played: 'Played',
    won: 'Won',
    bestActiveStreak: 'Best Active Streak',
    maxStreak: 'Max Streak',
    statsByLengthTitle: 'Streaks & Stats by Length',
    lengthPlayed: '{{length}}L Played',
    lengthWinPct: '{{length}}L Win %',
    lengthStreak: '{{length}}L Streak',
    lengthBest: '{{length}}L Best',
    changeUsernameTitle: 'Change Username',
    newUsernamePlaceholder: 'New username',
    saving: 'Saving...',
    updateUsernameBtn: 'Update Username',
    usernameUpdated: 'Username successfully updated!',
    usernameUpdateFailed: 'Failed to update username.',
    changePasswordTitle: 'Change Password',
    currentPasswordLabel: 'Current Password',
    currentPasswordPlaceholder: 'Current password',
    currentPasswordRequired: 'Current password is required.',
    newPasswordLabel: 'New Password',
    newPasswordPlaceholder: 'New password (min 6 chars)',
    confirmNewPasswordLabel: 'Confirm New Password',
    confirmNewPasswordPlaceholder: 'Repeat new password',
    updating: 'Updating...',
    updatePasswordBtn: 'Update Password',
    passwordUpdated: 'Password updated successfully!',
    passwordUpdateFailed: 'Failed to update password.',
    dangerZoneTitle: 'Danger Zone',
    dangerZoneDesc:
      'Permanently deactivate your account and anonymize your profile details. This action cannot be undone.',
    confirmPasswordLabel: 'Confirm Password',
    deletePasswordPlaceholder: 'Enter password to delete account',
    deleting: 'Deleting...',
    deleteAccountBtn: 'Delete My Account',
    deleteAccountFailed: 'Failed to delete account.',
    backToWordle: '← Back to Wordle',
    logOut: 'Log Out',
  },
  multiplayer: {
    heroTitle: '⚔️ Multiplayer Duel',
    heroDesc: 'Challenge a friend head-to-head on the same secret word in real time.',
    createRoomTitle: 'Create a Room',
    createRoomDesc: 'Choose word length and share your 6-character code.',
    creatingRoom: 'Creating Room...',
    createMatchBtn: 'Create {{length}}-Letter Match',
    joinByCodeTitle: 'Join by Code',
    joinByCodeDesc: 'Enter the room code shared by your opponent.',
    codePlaceholder: 'e.g. K7P9QM',
    joining: 'Joining...',
    joinMatchBtn: 'Join Match',
    backToSingleplayer: '← Back to Singleplayer',
    failedCreateRoom: 'Failed to create room.',
    failedJoinRoom: 'Failed to join room.',
    loadingRoom: 'Loading match room...',
    roomLabel: 'Room:',
    lettersTag: '{{length}} Letters',
    linkCopied: '✓ Link Copied',
    copyInvite: '🔗 Copy Invite',
    cancelRoom: 'Cancel Room',
    forfeit: 'Forfeit',
    waitingTitle: 'Waiting for Opponent...',
    waitingDescPrefix: 'Share code',
    waitingDescSuffix: 'or copy the invite link above.',
    secretWordLabel: 'Secret Word:',
    rematch: 'Rematch',
    lobby: 'Lobby',
    you: 'You',
    opponentDefault: 'Opponent',
    roomUnavailable: 'Room Unavailable',
    backToLobby: 'Back to Lobby',
    inviteCopiedToast: 'Invite link copied!',
    roomCodeCopiedToast: 'Room code: {{code}}',
    opponentJoinedToast: '{{username}} joined! Match started!',
    matchEndedToast: 'Match ended!',
    rematchCreatedToast: 'Rematch created! Joining...',
    youWon: 'You Won! 🏆',
    drawResult: 'It’s a Draw! 🤝',
    opponentWon: '{{username}} Won!',
    matchFinished: 'Match Finished',
    failedLoadRoom: 'Failed to load match room.',
    failedForfeit: 'Failed to forfeit.',
    failedRematch: 'Failed to start rematch.',
    hardModeToggle: 'Hard Mode (revealed clues must be reused)',
    reconnectedToast: 'Reconnected — match state synced.',
    tabHistory: 'My Match History',
    tabLeaderboard: 'Leaderboard',
    loadingHistory: 'Loading match history...',
    noHistory: 'No completed multiplayer matches yet.',
    colOpponent: 'Opponent',
    colResult: 'Result',
    colWord: 'Word',
    colMode: 'Mode',
    colAttempts: 'Tries',
    resultWon: 'Won',
    resultLost: 'Lost',
    resultDraw: 'Draw',
    resultCancelled: 'Cancelled',
    loadingLeaderboard: 'Loading leaderboard...',
    noLeaderboard: 'No ranked matches yet. Play a duel to claim #1!',
    colRank: '#',
    colPlayer: 'Player',
    colWins: 'Wins',
    colDraws: 'Draws',
    colLosses: 'Losses',
    colWinRate: 'Win %',
  },
  notFound: {
    title: 'Page Not Found',
    subtitle: 'The page you are looking for does not exist or is not available.',
    backToWordle: '← Back to Wordle',
  },
  admin: {
    title: 'Admin Panel',
    subtitle: 'Manage users, dictionary words, daily challenges, and multiplayer rooms.',
    refresh: 'Refresh',
    languageLabel: 'Dictionary:',
    tabOverview: 'Overview',
    tabUsers: 'Users',
    tabDictionary: 'Dictionary',
    tabChallenges: 'Daily Challenges',
    tabMatches: 'Matches',
    loadingMetrics: 'Loading metrics...',
    activeUsers: 'Active Users',
    totalUsersSub: '{{total}} total ({{deleted}} deleted)',
    adminsLabel: 'Admins',
    adminsSub: 'Active administrator account(s)',
    dictionaryWords: 'Dictionary Words',
    dictionaryWordsSub: '{{candidates}} answer candidates / {{total}} total',
    gamesAndMatches: 'Games & Matches',
    gamesAndMatchesSub: '{{daily}} daily · {{practice}} practice · {{active}} active rooms',
    breakdownTitle: 'Dictionary Breakdown by Length ({{lang}})',
    colLength: 'Length',
    colTotalWords: 'Total Words',
    colActiveWords: 'Active Words',
    colAnswerCandidates: 'Answer Candidates',
    lettersCount: '{{length}} letters',
    searchUsernamePlaceholder: 'Search username...',
    includeDeleted: 'Include deleted',
    search: 'Search',
    loadingUsers: 'Loading users...',
    colId: 'ID',
    colUsername: 'Username',
    colRole: 'Role',
    colPlayedWonStreak: 'Played / Won / Streak',
    colStatus: 'Status',
    colActions: 'Actions',
    statusDeleted: 'Deleted',
    statusActive: 'Active',
    statusInactive: 'Inactive',
    demote: 'Demote',
    makeAdmin: 'Make Admin',
    delete: 'Delete',
    restore: 'Restore',
    noUsersFound: 'No users found.',
    pageOfUsers: 'Page {{page}} of {{totalPages}} ({{totalCount}} users)',
    prev: 'Prev',
    next: 'Next',
    addNewWord: 'Add New Word',
    wordPlaceholder: 'Word (3-8 letters)',
    activeCheckbox: 'Active',
    candidateCheckbox: 'Answer candidate',
    addWordBtn: 'Add Word',
    filterWordPlaceholder: 'Filter word prefix...',
    allLengths: 'All lengths',
    allStatuses: 'All statuses',
    activeOnly: 'Active only',
    inactiveOnly: 'Inactive only',
    allWordTypes: 'All word types',
    answerCandidatesOnly: 'Answer candidates',
    filter: 'Filter',
    loadingWords: 'Loading words...',
    colWord: 'Word',
    colActive: 'Active',
    colAnswerCandidate: 'Answer Candidate',
    candidate: 'Candidate',
    guessOnly: 'Guess Only',
    noWordsFound: 'No matching words found.',
    pageOfWords: 'Page {{page}} of {{totalPages}} ({{totalCount}} words)',
    challengeDateTitle: 'Daily Challenge Date & Override',
    load: 'Load',
    generateMissing: 'Generate Missing for Date',
    overrideWordPlaceholder: 'Override word...',
    setChallenge: 'Set Challenge',
    loadingChallenges: 'Loading challenges...',
    colTargetWord: 'Target Word',
    colAttempts: 'Attempts',
    colSolved: 'Solved',
    colSolveRate: 'Solve Rate',
    edit: 'Edit',
    noChallengesForDate:
      'No daily challenges exist for {{date}} yet. Use "Generate Missing for Date" above.',
    statusWaiting: 'Waiting',
    statusInProgress: 'In Progress',
    statusFinished: 'Finished',
    statusCancelled: 'Cancelled',
    loadingMatches: 'Loading matches...',
    colRoom: 'Room',
    colHost: 'Host',
    colGuest: 'Guest',
    colCreatedUtc: 'Created (UTC)',
    cancelMatch: 'Cancel Match',
    noMatchesFound: 'No multiplayer matches found.',
    pageOfMatches: 'Page {{page}} of {{totalPages}} ({{totalCount}} matches)',
    msgRoleUpdated: 'Updated {{username}} to {{role}}.',
    msgUserDeleted: 'Soft-deleted user {{username}}.',
    msgUserRestored: 'Restored user {{username}}.',
    msgWordAdded: 'Added word "{{word}}".',
    msgWordUpdated: 'Updated "{{word}}".',
    msgWordDeleted: 'Deleted "{{word}}".',
    msgChallengeSet: 'Set {{length}}-letter challenge for {{date}} to "{{word}}".',
    msgChallengesGenerated: 'Generated missing challenges for {{date}}.',
    msgMatchCancelled: 'Cancelled match {{roomCode}}.',
    errLoadDashboard: 'Failed to load dashboard metrics.',
    errLoadUsers: 'Failed to load users.',
    errUpdateRole: 'Failed to update role.',
    errDeleteUser: 'Failed to delete user.',
    errRestoreUser: 'Failed to restore user.',
    errLoadWords: 'Failed to load words.',
    errAddWord: 'Failed to add word.',
    errUpdateWord: 'Failed to update word.',
    errDeleteWord: 'Failed to delete word.',
    errLoadChallenges: 'Failed to load daily challenges.',
    errSetChallenge: 'Failed to set daily challenge.',
    errGenerateChallenges: 'Failed to generate daily challenges.',
    errLoadMatches: 'Failed to load matches.',
    errCancelMatch: 'Failed to cancel match.',
    errWordLength: 'Enter a word with 3 to 8 letters.',
    errOverrideLength: 'Word must be exactly {{length}} letters.',
    confirmTitle: 'Confirm Action',
    confirmCancel: 'Cancel',
    confirmProceed: 'Confirm',
    confirmDeleteUser: 'Soft-delete user "{{username}}"? They will no longer be able to log in.',
    confirmDeleteWord: 'Permanently delete word "{{word}}"? This cannot be undone.',
    confirmCancelMatch: 'Force-cancel active match room "{{roomCode}}"? Both players will be notified.',
  },
  errorCodes: {
    INVALID_WORD_LENGTH: 'Word length must be between 3 and 8 letters.',
    WORD_LENGTH_MISMATCH: 'Word length does not match the challenge.',
    WORD_NOT_IN_DICTIONARY: 'Not in word list.',
    CHALLENGE_ALREADY_SOLVED: 'You have already solved today’s challenge.',
    MAX_ATTEMPTS_EXCEEDED: 'No attempts remaining for today.',
    HARD_MODE_POSITION_REQUIRED: 'Must use revealed correct letters in position.',
    HARD_MODE_LETTER_REQUIRED: 'Guess must include all revealed letters.',
    INVALID_CREDENTIALS: 'Invalid username or password.',
    USERNAME_TAKEN: 'Username is already taken.',
    INVALID_USERNAME: 'Username must be at least 3 characters long.',
    INVALID_PASSWORD: 'Password must be at least 6 characters long.',
    INVALID_CURRENT_PASSWORD: 'Current password is incorrect.',
    ROOM_NOT_FOUND: 'Multiplayer room not found.',
    ROOM_UNAVAILABLE: 'This room is already full or has already ended.',
    MATCH_NOT_STARTED: 'Waiting for an opponent to join the room.',
    MATCH_ALREADY_FINISHED: 'This match has already ended.',
    PLAYER_FINISHED: 'You have already completed your attempts in this match.',
    NO_WORDS_AVAILABLE: 'No words available for the selected length and language.',
    WORD_IN_USE: 'Word is used in existing games and cannot be deleted; deactivate it instead.',
    CANNOT_DEMOTE_SELF: 'You cannot demote yourself.',
    CANNOT_DELETE_SELF: 'You cannot delete your own account.',
    LAST_ADMIN: 'Cannot demote or delete the last active admin.',
    USER_ANONYMIZED: 'Anonymized users cannot be restored.',
    UNSUPPORTED_LANGUAGE: 'Unsupported language.',
  },
};
