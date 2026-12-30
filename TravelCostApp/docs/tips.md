# Tips

Settings > About > "Who makes this app" opens a letter from Hannes with three tips (`components/AboutMe/`, `util/tips.ts`). Tips are voluntary, can be given again and again, and unlock nothing.

## App Store Connect

Three in-app purchases of the type **Consumable**. The app looks them up by id, so the ids must match exactly, and Apple never lets you reuse one.

| Product ID | Price | English | German | French | Russian |
| --- | --- | --- | --- | --- | --- |
| `com.budgetfornomads.app.tip.small` | 0.99 | Tip: Coffee | Trinkgeld: Kaffee | Pourboire : un café | Чаевые: кофе |
| `com.budgetfornomads.app.tip.medium` | 3.99 | Tip: Street food | Trinkgeld: Streetfood | Pourboire : street food | Чаевые: уличная еда |
| `com.budgetfornomads.app.tip.large` | 9.99 | Tip: Hostel bed | Trinkgeld: Hostelbett | Pourboire : lit d'auberge | Чаевые: ночь в хостеле |

Description for all three:

- English: A voluntary thank you. Unlocks nothing.
- German: Freiwilliges Danke. Schaltet nichts frei.
- French: Un merci facultatif. Ne débloque rien.
- Russian: Добровольное спасибо. Ничего не открывает.

Each one also needs a review screenshot of the About me screen. Review note: "Settings > About > Who makes this app. Voluntary tip for the developer, unlocks nothing."

Apple wants the first consumable to be [submitted together with a new app version](https://developer.apple.com/help/app-store-connect/manage-submissions-to-app-review/submit-an-in-app-purchase/). Until the App Store sells the tips, the screen shows the letter without them. It needs no app update afterwards.

## RevenueCat

Import the three products. Leave them out of every **entitlement**: a consumable in the Premium entitlement would [unlock Premium forever](https://www.revenuecat.com/docs/platform-resources/non-subscriptions). Leave them out of the **current offering** too, because the paywall lists everything in it.
