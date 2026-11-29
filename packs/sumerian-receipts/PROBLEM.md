# Sumerian receipts

About 4,050 years ago, the kings of Ur ran a livestock center at Puzrish-Dagan, modern Drehem in Iraq. Its scribes logged every sheep, goat and ox that came in or went out, on small clay tablets, by the tens of thousands. They are among the best-documented bureaucracies of the ancient world, and most of them have never been put into English.

Scholars have done the hard part. The [ePSD2 Ur III corpus](https://oracc.museum.upenn.edu/epsd2/admin/ur3/) on Oracc transliterates the tablets and glosses them word by word: this sign is "lamb," this one is "to take," this is a man named Lu-dingira. What's missing is the English a non-specialist can read.

This pack asks a model to do that. Each task is one intact tablet from Puzrish-Dagan. The model glosses every word and then writes an English translation.

**What's checked, and what isn't.** The word glosses are checked by code against ePSD2's own glosses: every number, every name, every word. The English translation is not checked by code. It's a draft, published for Assyriologists to judge, labeled unverified.

**What "untranslated" means here.** None of these tablets has an English translation in the Oracc export this pack uses. Some may have been translated elsewhere, in a book, an article, or another database. We don't claim these are first translations.

**The data.** The Oracc JSON export of ePSD2/CDLI Ur III Corpus (`epsd2/admin/ur3`), released under CC0, exported 7 December 2022. This pack uses a slice of 3,000 tablets from Puzrish-Dagan. The transliterations come from the Cuneiform Digital Library Initiative and the Database of Neo-Sumerian Texts. The lemmatization is ePSD2's, made by Steve Tinney and collaborators, in part by machine.
