"""Reproduce this unverified, manually drafted reading from its preserved inputs.

This script formats a human-reviewable AI draft. It does not translate or certify it.
Run with Python's standard library, from any directory. No network access.
"""
import hashlib
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
SOURCE = [json.loads(s) for s in (HERE / 'source.jsonl').read_text().splitlines() if s.strip()]
BY_NUMBER = {p['scan'][-4:]: p for p in SOURCE}
ROWS = []


def person(name, role, line):
    return {'name': name, 'role': role, 'line': line}


def place(name, line):
    return {'name': name, 'line': line}


def date(as_written, normalized, line):
    return {'as_written': as_written, 'normalized': normalized, 'line': line}


def add(number, english, summary, people=(), places=(), dates=(), ships=(), corrections=(), notes='', **extra):
    source = BY_NUMBER[number]
    out_corrections = []
    for line, old, new, confidence in corrections:
        assert old in source['lines'][line - 1]['text'], (number, line, old)
        out_corrections.append({'line': line, 'htr': old, 'reading': new,
                                'confidence': confidence, 'basis': 'manuscript image; see image-checks.json'})
    ROWS.append({'scan': source['scan'], 'status': 'read', 'english': english.strip(),
                 'summary': summary, 'people': list(people), 'places': list(places),
                 'dates': list(dates), 'ships': list(ships), 'corrections': out_corrections,
                 'notes': 'Unverified machine draft. This manuscript image was inspected. ' + notes,
                 'image_checked': True, **extra})


add('0041', '''...sold them, simply to get some ready money into their hands, so that they could satisfy their servants with it and thus keep them in their service longer. Yet we still consider these among the best, because they thereby show that they still have some inclination to work and seek to get ahead by it.
The same happens with the livestock supplied to them from time to time by the Honourable Company for their necessary work and maintenance. One neglects or loses his sheep; another sells his draught oxen; a third barters away his milk cows; a fourth slaughters his livestock and eats it; a fifth saves his own livestock but prefers to steal an animal from the Hottentots, and afterwards eats that too with his neighbours.
Thus, last year three such fine fellows took a young cow belonging to the Caapmans out of the pasture, brought it into one of their houses, slaughtered it there and divided its meat among themselves. The aforesaid Caapmans complained to us about this and could not be pacified until we had let them choose and take away another cow from the Company's cattle enclosure in its place.
Although we sentenced each of the aforementioned cattle thieves to a fine of 10 reals, in addition to repayment for the stolen cow, not the slightest repayment has followed to this day. They all excuse this by their inability to pay and say outright that, if anyone wished to pull the skin over their ears or cut such a fine out of their flesh... [continues on scan 0042]''',
    'Officials describe settlers selling or consuming Company-supplied livestock, and a stolen Caapmans cow for which the Company supplied a replacement; the convicted settlers have paid nothing back.',
    people=[person('unnamed free farmers', 'subjects of the officials\' complaints', 2),
            person('unnamed hired servants', 'workers whom the farmers seek to retain by paying them', 2),
            person('Hottentosen', 'the officials\' derogatory collective term for Indigenous people', 13),
            person('Caapmans', 'community whose cow was stolen and which demanded a replacement', 16),
            person('three unnamed cattle thieves', 'settlers fined 10 reals each, plus repayment', 15)],
    dates=[date('verleden Jaer', '1664', 15)],
    corrections=[(6, 'dat er heer', "dat sij'er", 'high'),
                 (8, 'hadd', 'haer', 'high'),
                 (9, 'jarigen', 'haren', 'high'),
                 (10, 'verwaerlooft', 'verwaerloost', 'high'),
                 (12, 'veed', 'vee', 'high'),
                 (16, 'hoe', 'koe', 'high'),
                 (21, 'hoe', 'koe', 'high'),
                 (23, 'koedieren', 'koedieven', 'high'),
                 (29, 'voren', 'ooren', 'high')],
    notes='The opening is the continuation of scan 0040. HTR line 30 belongs at the top of this page, before line 2; the image establishes this reading-order repair. The skin/flesh language is the settlers\' reported defiant speech and continues on 0042, not a punishment reported as carried out. The historical term Hottentots is retained in the translation as the officials\' language. Caapmans is not silently replaced with a modern community identification. The stated 10 reals is per offender; no conversion is made.',
    reading_order_notes=[{'source_lines': [30, 2], 'note': 'Read line 30, then line 2 and following. The catchword wilde continues on 0042.'}])

add('0042', '''...to do so, they might go ahead, since they were kept here merely as slaves: as though those scoundrels had thereby suffered such great injustice or violence, or were still treated by us every day so horribly and unchristianly. In truth, many of their serious offences, deserving heavier fines and criminal punishment, are often, indeed much too often, overlooked. We therefore now judge it necessary, and consider the proper time to have come, to sift the most flighty birds out of that lazy, useless and harmful crowd, get rid of them in accordance with Your Honours' proposal and send them to Mauritius at the first opportunity.
What we have related above concerning these Cape farmers' poor and disorderly life here is indeed true and truthful. Your Honours wish henceforth to be supplied by us with true and instructive information. We therefore trust that no one will contradict us in this and present these matters differently to Your Honours from what we have now done here, and have done for three years in succession.
We must therefore add this in conclusion: if the aforesaid poor colonists, speaking only of honest and hardworking people, must remain here longer in this condition without the assistance of enslaved people, there is great reason to fear that they will not only never be able to get out of their debts, but will also, together with their wives and children, have to be fed and maintained by the Honourable Company... [continues on scan 0043]''',
    'Settlers reportedly compare their treatment to slavery. Officials reject the complaint, propose removing troublesome settlers to Mauritius, and renew their argument that other colonists require enslaved labour.',
    people=[person('unnamed complaining settlers', 'reported speakers who compare their treatment to slavery', 2),
            person('unnamed free farmers', 'some proposed for removal to Mauritius', 10),
            person('poor colonists, with wives and children', 'potential recipients of Company maintenance', 24),
            person('unnamed enslaved people', 'labour sought by the officials for the colonists', 26)],
    places=[place('Mauritius', 13)],
    corrections=[(1, 'wildel', 'wilde', 'high'),
                 (1, 'verij', 'vrij', 'high'),
                 (4, 'forribel', 'horribel', 'high'),
                 (25, 'sulpe', 'hulpe', 'high'),
                 (26, 'set', 'het', 'high'),
                 (27, 'minmermeer', 'nimmermeer', 'high')],
    notes='Both the settlers\' comparison with slavery and the rebuttal belong to reported colonial speech. They do not establish that the settlers were enslaved. Removal to Mauritius is proposed, not reported as completed. Ligste vincken is retained as a bird metaphor, provisionally rendered most flighty birds; the exact force merits a specialist\'s check. Vrome is rendered honest here, without imposing a specific religious test. Line 23 is a stray mark, not a missing clause.')

add('0043', '''...as we have already been compelled to begin doing for some of them this year, because of the poor grain harvest. We therefore most humbly request that Your Honours consider means by which we might best be supplied with as many enslaved people from Guinea or Angola, or annually with the return fleet from Batavia, even if only 20 or 25 people each time, as Your Honours consider good and necessary here for the aforesaid purpose. Your Honours can now see that our voyages to Madagascar to fetch such people for service have failed to succeed for two years in succession.
Our latest completed trading books will show that a cash sum of ƒ 1268.16.1 remained in our keeping. This had accumulated over a long period from penalties and fines, together with generous gifts at the celebration of the Lord's Holy Supper and the ordinary Sunday collections when sermons are preached, solely for the benefit of the poor here.
By our resolution of 4 October 1664, it was decided to use these funds from time to time to give some assistance to the most needy householders and to poor newly arrived people, especially those burdened with many small children. As we already began doing last year, we distributed 90 guilders from it, as charity, to those in greatest need... [continues on scan 0044]''',
    'Officials ask for enslaved people from Guinea, Angola or Batavia after two unsuccessful years of Madagascar voyages. They separately describe a poor-relief fund and 90 guilders already distributed to needy households.',
    people=[person('unnamed enslaved people', '20 or 25 per voyage suggested for supply via Batavia', 8),
            person('poor householders and new arrivals', 'intended beneficiaries of the relief fund', 24),
            person('unnamed small children', 'children in needy households', 26)],
    places=[place('guine', 6), place('angola', 7), place('battavia', 8), place('madagascar', 11)],
    dates=[date('dit Jaer', '1665', 2), date('4=en october A„o 1664', '1664-10-04', 23),
           date('verleden Jaer', '1664', 27)],
    corrections=[(2, 'genootdruckt', 'genootdruckt', 'low'),
                 (5, 'doos', 'doch', 'high'),
                 (13, 'salen', 'halen', 'high'),
                 (19, 'mulde', 'milde', 'high'),
                 (20, 'sondaersse', 'sondaechse', 'high'),
                 (24, 'santreijckingen', 'hantreijckingen', 'high'),
                 (24, 'alderbesoeftigste', 'alderbehoeftigste', 'high')],
    notes='The request to import enslaved people and the poor-relief paragraph are separate administrative matters. No connection between this fund and purchasing enslaved people is asserted. Stucx is the officials\' counting word; the English identifies those counted as people. Money is transcribed in its three-part historical notation, not as a decimal sum. The church collections include communion gifts and Sunday collections. The completed distribution is 90 guilders; the larger sum is the fund\'s stated cash balance. No people are named individually on this page.')

add('0044', '''...we therefore now respectfully ask Your Honours whether we may continue henceforth with such modest distributions, or whether, for some other consideration unknown to us, we must cease them and use the money for something else.
From the Company's cultivated lands we received the following kinds and quantities of grain last year, 1664:
Wheat: 240 5/8 mudden.
Rye: 76 13/16 mudden.
Barley: 113 1/2 mudden.
Oats: 20 1/2 mudden.
White beans: 7 9/16 mudden.
Peas: 1 1/8 mudden.
Buckwheat: 12 11/16 mudden.
From the Bosheuvel:
Wheat: 18 mudden.
Rye: 5 mudden.
Barley: 6 mudden.
Beans: 1 5/16 mudden.
And from the free people:
Wheat: 65 mudden.
Barley: 115 1/2 mudden.
Oats: 2 3/4 mudden.
Together amounting to 323 5/8 mudden of wheat, 81 13/16 of rye, 235 of barley, 23 1/4 of oats, 8 7/8 of beans, 1 1/8 of peas and 12 11/16 of buckwheat, which would make about 36 1/8 lasten of grain altogether... [continues on scan 0045]''',
    'Officials ask permission to continue poor relief, then list the 1664 grain receipts from Company fields, Bosheuvel and free settlers, with separate quantities and totals.',
    people=[person('vrijelieden', 'free settlers supplying the listed grain', 21)],
    places=[place('Bosseuvel', 29)],
    dates=[date('verleden Iaer 1664', '1664', 6)],
    corrections=[(7, 'gaanen', 'granen', 'high'),
                 (9, '240 1/7', '240 5/8', 'high'),
                 (10, '76 1/16', '76 13/16', 'high'),
                 (12, 'saver', 'haver', 'high'),
                 (13, '7 3/16', '7 9/16', 'high'),
                 (14, '1/8', '1 1/8', 'high'),
                 (15, '1/16', '12 11/16', 'high'),
                 (20, '1 1/16', '1 5/16', 'high'),
                 (24, '2¼', '2 3/4', 'high'),
                 (25, '323 1/8', '323 5/8', 'high'),
                 (26, 'saver', 'haver', 'high'),
                 (26, '8 /', '8 7/8', 'high'),
                 (27, '12 1/16', '12 11/16', 'high')],
    notes='This table required image reading: the HTR loses whole numbers, fraction numerators and the location of the Bosheuvel heading. HTR line 16 (12) is part of the buckwheat entry in line 15, not an extra row. Line 29 is the heading above the second group of figures, not a label for the final total. All seven commodity subtotals match their component entries in exact fractional arithmetic with the proposed image readings. Mudden and lasten are retained as historical units; no modern-volume conversion is asserted. The final total is qualified as approximate in the source.',
    reading_order_notes=[{'source_lines': [15, 16], 'note': 'The buckwheat quantity is 12 11/16, one entry.'},
                         {'source_lines': [29, 17, 18, 19, 20], 'note': 'Bosseuvel heads the second group of grain receipts.'}])

add('0045', '''...which is fully five lasten less than we had the year before. But this year's latest harvest promises to turn out as badly as any here has ever done. Its cause has been touched on above; we hope for something better hereafter.
The expenditure last year on the 27 ships which called here for refreshment, together with the hospital account, amounts, as the books being sent will show, to ƒ 13283.15.1.
The expenses of this station, with the ordinary rations and allowances, as well as the money advanced on the men's accounts and credited towards payment of their monthly wages, now amount, considering that this garrison consists of more than 200 people, to ƒ 56455.6.4.
Against this must be deducted all the profits which accrued in the past year on various merchandise and provisions, and which proved greater than ever, namely ƒ 39992.16.2.
There thus still remains a deficit of ƒ 16462.10.2.
Here, however, it should be noted that this great deficit arises from the sum of ƒ 7720.14.1 which had to be spent last year on further substantial construction at this fort, as we shall discuss more fully below in its proper place. Once the aforesaid expensive construction has been completed, we hope that the profits will then surpass the expenses, or at least balance them.''',
    'The letter reports disappointing harvests, the cost of refreshing 27 ships, the station\'s expenditure and profits, and a deficit attributed to continuing fort construction.',
    people=[person('garrison of more than 200 people', 'personnel whose rations and wages enter the station account', 15)],
    dates=[date('verleden Jaer', '1664', 7), date('dit Jaer', '1665', 3)],
    corrections=[(2, 'selasten', '5 lasten', 'high'),
                 (4, 'eijt', 'oijt', 'high'),
                 (8, 'Vverschen', 'ververschen', 'high'),
                 (10, 'Teboecken', 'boecken', 'high'),
                 (10, '13233', '13283', 'high'),
                 (13, 'Vstreckt', 'verstreckt', 'high'),
                 (19, 'D oorgangen', "d'overgangen", 'high'),
                 (20, 'der gevallen', 'vervallen', 'medium'),
                 (20, 'boijt', 'ooijt', 'high'),
                 (33, 'sullen', 'houden', 'high')],
    notes='The 27-ship expense is visually read as 13283, not the HTR\'s 13233; it is a separate reported figure and is not added again to the station expense. The spending-minus-profit calculation agrees exactly with the stated deficit using 20 stuivers per guilder and 16 penningen per stuiver. The phrase ending als ooijt is read as greater than ever, not as a reference to booty. Vervallen is provisionally understood as accrued. The officials\' explanation of the deficit is retained as their explanation; this is not a reconstructed modern set of accounts. The next scan starts a new paragraph with Omme; it is not needed to complete this paragraph.')

add('0046', '''To reach that end, and first to show that we too seek here to discover, little by little, anything which might help relieve these burdens somewhat, last year for the first time we obtained the following modest returns by selling for cash our surplus dairy produce, Cape-brewed beer, freshly baked bread and some horses bred here. We duly credited these to Your Honours among the aforesaid general profits, namely:
From dairy produce, over and above what was supplied daily to the sick and consumed in the commander's house last year: ƒ 216.5.8.
From 89 half-aams of Cape-brewed beer, which a certain burgher here retailed in small measure at 4 heavy dubbeltjes, or 10 stuivers in light money, per kan: ƒ 1291.0.0.
Profit on 168 1/2 mudden of wheat and rye flour baked into bread for people coming and going: ƒ 138.0.0.
From 16 head, comprising old mares and foals born here, likewise sold for cash to the highest bidders among the free people: ƒ 814.0.0.
These returns amount to ƒ 2459.5.8.
In addition, we have also sold some wine grown here at 36 stuivers per kan, which we shall likewise bring into account next year. And when the small profits... [continues on scan 0047]''',
    'A four-entry table records cash returns from surplus dairy produce, Cape-brewed beer, bread and horses; locally grown wine will enter the following year\'s account.',
    people=[person('unnamed sick people', 'daily recipients of dairy produce', 14),
            person('unnamed commander', 'his household also consumes dairy produce', 14),
            person('unnamed burgher', 'retailer of Cape-brewed beer', 19),
            person('vrijeluijden', 'buyers of the mares and foals at auction', 28)],
    dates=[date('verleden Jaer', '1664', 7), date('toecomende Iaer', '1666', 35)],
    corrections=[(9, 'oorg', 'oocq', 'high'),
                 (18, 'halff amen', 'halff aemen', 'medium'),
                 (24, 'verbacken', 'verbacken', 'low'),
                 (30, '2459„ 5„18', '2459„ 5„8', 'high')],
    notes='The HTR reads the right-hand amount column after the description column; the image supplies each amount\'s alignment. In source-line terms, dairy is 13-17 with amount 16; beer 18-23 with amount 31; bread 24-26 with amount 32; horses 27-29; total 33 with amount 30. The 16 horses comprise the mares and foals together, not 16 mares plus an additional unnumbered group. The four monetary entries add exactly to 2459.5.8; the HTR\'s final 18 is not accepted. Half-aams, mudden, kan, heavy dubbeltjes and light money are retained without a modern conversion. The table calls these returns winsten; it does not provide independent production costs for calculating modern net profit. The future-year normalization 1666 follows the letter\'s 1665 date, not the accounting year 1664.',
    reading_order_notes=[{'source_lines': [13, 14, 17, 16], 'note': 'Dairy description and its aligned amount.'},
                         {'source_lines': [18, 19, 20, 21, 22, 23, 31], 'note': 'Beer description and its aligned amount.'},
                         {'source_lines': [24, 25, 26, 32], 'note': 'Bread description and its aligned amount.'},
                         {'source_lines': [33, 30], 'note': 'Table total.'}])

add('0047', '''...which in due course we hope to obtain from the olive and other fruit trees are added, and these are reinforced by modest duties which we intend this year to impose on those who sell wine and beer, these small returns can be made greater and more substantial from year to year, especially those from brewing beer. But because hops, as related above, do not thrive here, we continue most humbly to ask Your Honours to remember us each year with no more than half a sack of that bitter herb.
As for our building works, especially the required improvements to this fort, we report that we have brought the newly begun outerwork, standing close to it outside on the beach, so far forward that it is now enclosed all round by its thick walls: on the east by the gable of the hospital, and on the west by the gable of another range of houses, at the rear on both sides with the two stairways right up to and into the fort's moat. Instead of the two masonry dams which we ought at the same time to have carried across the aforesaid moat, we have for the present had two rows of thick posts erected in it, because the rumours of war with England seemed to allow us no more time for that.
Since the intended models of it could not be sent to Your Honours last year because Commander Wagenaer was incapacitated, a representation of the aforesaid outerwork alone now goes over... [continues on scan 0048]''',
    'Officials hope to expand income from produce and duties on drink sellers, ask for half a sack of hops annually, and describe fort works hastened by rumours of war with England.',
    people=[person('Wagenaer', 'commander whose incapacity delayed sending the models', 31),
            person('unnamed wine and beer sellers', 'subjects of the proposed modest duties', 4)],
    places=[place('England', 27)],
    dates=[date('dit Jaer', '1665', 4), date('verleden Iaer', '1664', 29)],
    corrections=[(2, 'vlijff', 'olijff', 'high'),
                 (11, 'Everhaelt', 'verhaelt', 'high'),
                 (19, 'set', 'het', 'high'),
                 (24, 'heeren', 'beeren', 'high'),
                 (25, 'divers', 'dwers', 'high')],
    notes='The small request is for half a sack of hops each year, not the total beer output. Imposities are duties on drink sellers; the text does not say that these had already been collected. Steene beeren are masonry dams across a fortification moat, not stone gentlemen: the general technical sense is supported by the Rijksdienst voor het Cultureel Erfgoed\'s thesaurus, cited in READING_NOTES.md. The stairway/gable layout is translated closely and merits architectural review. English war rumours are what the source states; no battle or completed attack is inferred. Impotentie is rendered incapacity, without diagnosing its cause.')

add('0048', '''...aboard the admiral's ship Walcheren. First a carpenter reproduced the outer walls in wood and fixed them on an oak board. Wagenaer himself then added the rest of the interior in paper and finished it only simply; otherwise that fiddly work would have taken too much of the time which he then had to spend on much more necessary matters.
Nevertheless, we trust that Your Honours will understand from it the true shape and size according to its scale in feet, and will be well satisfied with it. We have always pressed on with it as much as possible. Yet, for lack of suitable workmen, we have not been able to bring it to the degree of completion now shown by this small model. We are still busy every day raising the great wall on the west side and putting the roof on the houses adjoining it.
Both batteries must accordingly still be raised higher, the tower-like roof set above the gate, and the stairway on the west side completed. All this could be accomplished in three, or at most four, months if the long summer days were as near to us as the approaching winter is. We fear that the rain will again cause us most of the obstruction, so that plastering and [unclear finishing term] inside and out may well take the rest of this whole year.
In the aforesaid outerwork we have now obtained suitable space in lofts... [continues on scan 0049]''',
    'A model sent on Walcheren has wooden outer walls on an oak board and a paper interior made by Wagenaer. Officials warn that the real building is less complete than the model, with winter rain likely to delay it.',
    people=[person('unnamed carpenter', 'maker of the wooden outer walls of the model', 2),
            person('Wagenaer', 'maker of the paper interior of the model', 4),
            person('unnamed suitable workmen', 'said to be in short supply', 13)],
    dates=[date('dit heel Iaer', '1665', 27)],
    ships=[{'name': 'Walcheren', 'line': 1}],
    corrections=[(1, 'Deorwercq', 'Voorwercq', 'high'),
                 (6, 'sutselwercq', 'futselwercq', 'high'),
                 (19, 'sooger', 'hooger', 'high'),
                 (25, 'belethiev in', 'belet hier in', 'medium'),
                 (27, 'Clutsen', 'Cleitsen [?]', 'low'),
                 (27, 'seel', 'heel', 'high')],
    notes='The miniature is a physical model, not merely a paper plan. Only the outer walls are explicitly wooden; the interior is paper. The source itself warns that the actual construction is less complete than the miniature. Slegjes afgedaen is rendered finished only simply; it does not mean that the model was discarded. Futselwercq is provisionally fiddly work. The term after pleijsteren is not securely resolved: the image suggests Cleitsen, and the English leaves it unresolved instead of confidently substituting whitewashing. The three-to-four-month estimate is conditional on long summer days; it is not a promised completion date. No claim is made to have located the surviving model.')

add('0049', '''...for storing a good quantity of grain, especially one above the hospital, where more than 80 lasten of the rice recently brought to us from Batavia by the Calff have been poured out and locked away as a reserve.
But it has not proved possible to house all the Company's enslaved people, who together with the women and children now number more than 80, in that outerwork, as Your Honours would gladly have seen. Nowhere in it was any space found left for them. We have therefore had them take up quarters in the Company's garden, towards the front, nearest the head gardener and scarcely a musket shot from the fort, all in one row under a good, tight roof. There those filthy, dirty people are always near the water and well situated, so that at any time, should anything arise, we can draw them inside and take them into our keeping.
We duly informed Your Honours last year, by the letters and books sent with the most recent return fleet departing from here, of the expenditure on the often-mentioned outerwork in 1663, which then amounted to ƒ 1219.18.4.
Subsequently, namely from the first of January to the last of December 1664, after closing the books we find that further expenditure on the aforesaid work, for paid-for floor tiles and masonry bricks, roof tiles, timber, nails, iron and other things, is clearly set out in the account in the specification book... [continues on scan 0050]''',
    'Rice is stored above the hospital. More than 80 Company enslaved people, including women and children, are housed in the garden because the outerwork lacks room; the letter then resumes the construction account.',
    people=[person('Company enslaved people, with women and children', 'group numbering more than 80, housed in the Company garden', 7),
            person('unnamed head gardener', 'location reference for the garden quarters', 13)],
    places=[place('battavia', 5), place('Compagnies thuijn', 12)],
    dates=[date('1663', '1663', 20), date('verleden Iaer', '1664', 21),
           date('primo Jannuarij', '1664-01-01', 25), date('ultimo xber 1664', '1664-12-31', 25)],
    ships=[{'name': 'Calff', 'line': 5}],
    corrections=[(13, 'sovenier', 'hovenier', 'high'),
                 (16, 'vuijliff', 'vuijligh', 'medium'),
                 (18, 'sooder', 'soo der', 'high'),
                 (22, 'Retsourvoot', 'Rethourvloot', 'high'),
                 (26, 'fluijten', 'sluijten', 'high'),
                 (27, 'veloer', 'vloer', 'high'),
                 (28, 'soutwercken', 'houtwercken', 'high')],
    notes='The two quantities over 80 describe different things: rice measured in lasten and people counted by heads. They are not exact totals. The disparaging description filthy, dirty people is the officials\' wording, retained as evidence of their attitude, not an assessment by this draft. Bewaringh is left as keeping: the paragraph alone does not settle the balance of protection and confinement intended. No one in the enslaved group is individually named. No garden building is identified with a later structure. The 1663 cost and the separate 1664 accounting period are preserved. Floor tiles is the contextual rendering of vloer[steenen] alongside masonry bricks; the material list has not been silently collapsed into a modern cost category.')

add('0050', '''...as clearly expressed there, a further ƒ 7401.18.1 has been spent.
To this are added only the extra payments which we have from time to time given to certain soldiers who could do carpentry, masonry and smithing, specifically for the sake of the aforesaid work. These amount to ƒ 318.16.0.
Thus the further expenditure on the aforesaid work last year amounts to ƒ 7720.14.1.
But if Your Honours should consider that all the wages and board money earned last year by 14 carpenters, 15 masons and 9 smiths, each earning from 9 to at most 16 guilders per month, ought likewise to be separately entered and charged to the often-mentioned work, this would amount to ƒ 6127.17[?].13.
We think, subject to Your Honours' correction, that this should be charged to the whole garrison rather than to the aforesaid building works. Otherwise all the labourers, stone breakers, lime burners, those working the boats, and those driving the wagons and bringing stone, and so forth, would also have to be included. They are all soldiers or sailors and, together with the aforesaid workmen, help carry out their expeditions and watches day and night. They have all helped work on it, except the men with disabilities who guard the gate by day.
And although the aforesaid workmen are not always continuously at... [continues on scan 0051, outside this batch]''',
    'The construction subtotal is 7401.18.1 plus 318.16.0 in extra payments. Officials argue that ordinary wages and board for soldier craftsmen should remain a garrison expense, and describe other soldiers and sailors contributing labour.',
    people=[person('unnamed soldier craftsmen', 'recipients of extra construction payments', 3),
            person('14 carpenters, 15 masons and 9 smiths', 'craftsmen whose ordinary wages and board the officials discuss', 10),
            person('labourers, stone breakers and lime burners', 'additional workers, identified as soldiers or sailors', 19),
            person('boatmen and wagon drivers', 'workers who also help with duties and watches', 20),
            person('men with disabilities guarding the gate', 'exception to the statement that everyone helped build', 27)],
    dates=[date('verleden Iaer', '1664', 10)],
    corrections=[(1, '17401', '7401', 'high'),
                 (6, 'wergs', 'wercks', 'high'),
                 (15, '6127//13/13', '6127„17[?]„13', 'medium'),
                 (24, 'tocsten', 'tochten', 'high'),
                 (27, 'Treupelen', 'Creupelen', 'high')],
    notes='The image reads 7401.18.1, not 17401.18.1. Adding 318.16.0 gives exactly 7720.14.1, independently agreeing with the total here and on 0045. The middle component of 6127.17.13 appears overwritten; 17 is proposed but explicitly uncertain. No arithmetic relation determines that digit. Ordinary wages and board are being distinguished from extra construction payments; the officials do not deny that these workers built the fort. The 14/15/9 counts are categories totalling 38 craftsmen, not the entire garrison. Creupelen is the period\'s derogatory disability term, rendered men with disabilities without inventing a diagnosis. The final clause is genuinely incomplete within this batch.')


# Identical old/new strings are explanatory possibilities, not transcription corrections.
for row in ROWS:
    row['corrections'] = [c for c in row['corrections'] if c['htr'] != c['reading']]

RUN = {
    'model': 'OpenAI GPT-6',
    'model_id': None,
    'agent': 'Codex',
    'operator': 'Justin Neuman',
    'date': '2026-12-03',
    'images': 'yes',
    'notes': 'Unverified continuation of the 19 April 1665 Cape letter, inventory 3999, scans 0041-0050. All ten manuscript images inspected; selected numerical and lexical passages also viewed at higher resolution. One model drafted and checked this reading; no independent model or specialist review. The exact model identifier is unavailable. The operator credit identifies the requester, not a human translator. Previous authorization to submit this work back to Unsolved Humanities continues for this batch. Source data was selected using the repository\'s unchanged next_batch.py. See READING_NOTES.md for provenance and limitations.'
}

HIGHLIGHTS = [
    {'scan': BY_NUMBER['0048']['scan'],
     'what': 'The commander sends a fort model with wooden outer walls and a paper interior, while warning that the real fort is less finished than the miniature.',
     'why': 'Like the wooden pears in the preceding batch, a crafted object carries evidence home. This account also exposes the difference between the model and the building it represents.',
     'quote': 'First a carpenter reproduced the outer walls in wood and fixed them on an oak board. Wagenaer himself then added the rest of the interior in paper and finished it only simply; otherwise that fiddly work would have taken too much of the time which he then had to spend on much more necessary matters.'},
    {'scan': BY_NUMBER['0041']['scan'],
     'what': 'After three settlers steal and slaughter a Caapmans cow, the community demands redress and the Company supplies a replacement; the settlers have paid nothing back.',
     'why': 'The officials\' own report records Indigenous people pressing a claim, Company liability in practice, and settler nonpayment. It remains the officials\' account, without the community\'s direct testimony.',
     'quote': 'The aforesaid Caapmans complained to us about this and could not be pacified until we had let them choose and take away another cow from the Company\'s cattle enclosure in its place.'},
    {'scan': BY_NUMBER['0047']['scan'],
     'what': 'Cape officials hope to expand beer income but cannot grow hops successfully, and ask the directors for half a sack each year.',
     'why': 'The small supply request puts an everyday ingredient inside a colonial budget argument. The preceding page records 89 half-aams of Cape-brewed beer and a local retailer.',
     'quote': 'But because hops, as related above, do not thrive here, we continue most humbly to ask Your Honours to remember us each year with no more than half a sack of that bitter herb.'}
]

def dump(name, value):
    (HERE / name).write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def main():
    assert len(ROWS) == 10
    assert [r['scan'] for r in ROWS] == [s['scan'] for s in SOURCE]
    for h in HIGHLIGHTS:
        r = next(r for r in ROWS if r['scan'] == h['scan'])
        assert h['quote'] in r['english']
    dump('run.json', RUN)
    dump('highlights.json', HIGHLIGHTS)
    (HERE / 'pages.jsonl').write_text(''.join(json.dumps(r, ensure_ascii=False) + '\n' for r in ROWS), encoding='utf-8')
    md = ['# Cape letters: C1591, 19 April 1665', '',
          'Unverified. Not yet reviewed by a reader of 17th-century Dutch.', '',
          'Draft by OpenAI GPT-6 in Codex, requested by Justin Neuman, 3 December 2026. This continues the letter in inventory 3999 after scans 0011-0040, previously submitted in C1588-C1590. It covers scans 0041-0050 and is not the end of the letter.', '',
          'All ten manuscript images were inspected. The source links below lead to the archive. The original numbered HTR is preserved in source.jsonl; proposed corrections, metadata and uncertainty are in pages.jsonl. See READING_NOTES.md and NUMERICAL_AUDIT.md for the method and accounts.', '']
    for row, source in zip(ROWS, SOURCE):
        md.extend(['## Scan ' + row['scan'], '',
                   '[Archive record](' + source['record'] + ') · [Manuscript image](' + source['image'] + ')', '',
                   row['english'], '', '**Reading note:** ' + row['notes'], ''])
    (HERE / 'TRANSLATION.md').write_text('\n'.join(md), encoding='utf-8')
    print(f"C1591: {len(ROWS)} pages drafted; {sum(len(r['english'].split()) for r in ROWS)} English words; {sum(len(r['corrections']) for r in ROWS)} proposed HTR corrections.")


if __name__ == '__main__':
    main()
