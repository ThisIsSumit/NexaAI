# Eval results

Run on 2026-12-26 with `pnpm eval`. Embeddings: `voyage-4`. Answers: `gemini-3.5-flash-lite`.

| Measure                                                            | Result              |
| ------------------------------------------------------------------ | ------------------- |
| **Retrieval hit rate**: the expected page is in the top 8 passages | **100% (20 of 20)** |
| Expected page ranked first                                         | 75% (15 of 20)      |
| Expected page in the top 3                                         | 100% (20 of 20)     |
| Hit rate when both documents are searched together                 | 100% (20 of 20)     |
| **Citation accuracy**: citations that point to the expected page   | **100% (21 of 21)** |
| Answers with at least one citation of the expected page            | 95% (19 of 20)      |
| Questions answered with "This isn't in your documents."            | 0 of 20             |

## How to read this

- There are 20 questions about two PDFs in `evals/fixtures`: a 12-page lease (12 passages) and a 16-page study (16 passages). Both were written for this project, and so were the questions, so real documents may score differently.
- The documents are short. Picking 8 passages at random would already reach a hit rate of 58%, so the ranks say more than the hit rate. Searching both documents means choosing 8 from 28.
- Each question has one expected page. A citation of another page counts as wrong, even when that page supports the answer too.
- Answers vary a little from run to run. Retrieval does not.

## Every question

| Question                                                | Document              | Expected page | Rank | Pages cited | Answer                                                                                                                                                                               |
| ------------------------------------------------------- | --------------------- | ------------- | ---- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| How long before I leave do I have to tell the landlord? | Lease_Agreement       | 4             | 1    | 4           | You must give **sixty days of written notice** to end the lease [1].                                                                                                                 |
| How much could I lose if I move out early?              | Lease_Agreement       | 5             | 2    | 5           | If you leave before the lease term ends, **the landlord may keep one month's rent from the security deposit** [2].                                                                   |
| By how much can the rent go up if I renew?              | Lease_Agreement       | 2             | 1    | 2           | The rent offered for a renewal may **not be more than four percent above the rent paid in the last month of the term** [1].                                                          |
| What happens if I pay the rent late?                    | Lease_Agreement       | 3             | 1    | 3           | If the rent arrives after the fifth day of the month, **a late fee of 75 dollars applies** [1].                                                                                      |
| Is water included in what I pay?                        | Lease_Agreement       | 6             | 1    | 6           | The rent includes cold water, while **hot water is metered separately** for each apartment and billed every three months [1].                                                        |
| The heating is broken. How fast must it be fixed?       | Lease_Agreement       | 7             | 1    | 7           | The landlord must begin work on a loss of heat within **twenty-four hours** [1].                                                                                                     |
| Can the landlord come in without telling me first?      | Lease_Agreement       | 8             | 1    | 8           | Yes, the landlord may enter without notice **in an emergency, such as a fire, a gas leak or a burst pipe** [1].                                                                      |
| Can I have a big dog?                                   | Lease_Agreement       | 9             | 1    | 9           | No, you cannot have a big dog because **pets must weigh less than 12 kilograms** [1]. Service animals are an exception to this size limit [1].                                       |
| How long can a friend stay with me?                     | Lease_Agreement       | 10            | 1    | 10          | A guest may stay for **up to fourteen nights in any three months** without approval [1]. After that period, the guest needs the landlord's permission to stay longer [1].            |
| Do I need my own insurance, and for how much?           | Lease_Agreement       | 11            | 1    | 11          | Yes, the tenant must keep renter's insurance with a **liability cover of at least 100,000 dollars** for the entire term [1].                                                         |
| Which town rents the most?                              | Battery_Storage_Study | 4             | 1    | 4           | **Eastfen** has the highest share of renting households, with 61 percent of its households renting [1].                                                                              |
| Why was one of the batteries finished late?             | Battery_Storage_Study | 6             | 2    | 6           | The battery in Coldharbor was finished eleven weeks late because a **transformer arrived with a cracked insulator** and had to be rebuilt [2].                                       |
| When during the day were the batteries filled up?       | Battery_Storage_Study | 7             | 1    | 7           | The batteries were charged **mainly between ten in the morning and three in the afternoon** [1].                                                                                     |
| How was the privacy of the households protected?        | Battery_Storage_Study | 8             | 1    | 8           | Names and addresses were removed from the data before it reached the research team, and homes were identified only by a **random number** [1].                                       |
| Why did the battery help Coldharbor least?              | Battery_Storage_Study | 9             | 3    | none        | The battery helped Coldharbor least because the fish-processing plant often runs a night shift, and **the battery was not large enough to cover it**.                                |
| How much solar energy was no longer wasted?             | Battery_Storage_Study | 10            | 1    | 10          | The batteries saved **1,140 megawatt-hours** of solar power that would have otherwise been lost [1].                                                                                 |
| Did renters save less than people with solar panels?    | Battery_Storage_Study | 11            | 1    | 11          | Yes, **renters saved an average of 9.20 dollars per month, while owners with solar panels saved 14.10 dollars** [1].                                                                 |
| How many years will the batteries last?                 | Battery_Storage_Study | 12            | 2    | 12          | At the current rate, the batteries will reach the end of their useful life at 70 percent capacity **after about fourteen years** [2].                                                |
| Who paid for the pilot?                                 | Battery_Storage_Study | 14            | 1    | 14          | The pilot was paid for by the state energy fund, which provided **3.5 million dollars**, the utility which paid 2 million, and the university which contributed 400,000 dollars [1]. |
| What size of battery should future sites have?          | Battery_Storage_Study | 16            | 2    | 16          | Future sites should use **several batteries of about 500 kilowatt-hours each** instead of a single large battery [2].                                                                |
