export const EN_TRANSLATIONS = {
  app: {
    title: 'WORDLE',
    daily: 'Daily',
    practice: 'Practice',
    letters: 'Letters:',
    newWord: 'New Word',
    hardModeBadge: 'HARD',
  },
  board: {
    notEnoughLetters: 'Not enough letters',
    notInWordList: 'Not in word list',
    gameOver: 'Game Over!',
    alreadySolvedToday: 'You already solved today’s challenge! 🏆',
    solvedPractice: 'Solved! 🏆',
    playAnotherPractice: 'Play Another {{length}}-Letter Word →',
    unableToStartPractice: 'Unable to start practice game',
    startingPractice: 'Starting practice session...',
    guestBannerPrefix: 'Playing as guest ({{length}}L).',
    guestBannerSuffix: 'to sync streaks & stats across devices.',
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
    INVALID_CURRENT_PASSWORD: 'Current password is incorrect.',
  },
} as const;

export type TranslationDictionary = typeof EN_TRANSLATIONS;
