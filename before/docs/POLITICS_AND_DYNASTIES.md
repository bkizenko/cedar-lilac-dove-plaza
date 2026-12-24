# Who owns the fleet?

Political design and implementation sequence • 21 December 2026 • source audit at `1b4cb7d`

**Status** — Proposed. The code inventory below is a source reading. None of the new scenarios, rights or interfaces have passed playtests. Use [The last grain boat](CAMPAIGN-PLAYTEST.md) as the first fixture. Leave grand politics dormant until there is something worth negotiating over.

## The first story to make playable

A river city offers the port winter grain for an escort. The upland town will repair a hull in return for permission to sell timber at the quay. The only ready boat is out fishing. Selecting the moored fleet shows which families depend on its catch and when the grain will no longer arrive in time.

| Player order | Visible consequence | Longer consequence |
| --- | --- | --- |
| Send our own crew | The boat comes home for provisions. Its crew stops fishing and visibly joins the grain carrier. | The port owns the hull, trains the crew and absorbs the interruption. |
| Hire the upland house | A real payment waits with its carrier. The other house must have a suitable hull, workers and water access. An unreachable bid is unavailable and explains why. | It keeps the ship and acquires the commercial relationship. Its next refusal hurts more. |
| Sail alone | The transport departs without guards. The old fishing route stays busy. | It might get through. Only a witnessed encounter can produce interception or theft. |
| Offer a later sailing | A messenger carries revised terms. The grain stays ashore until the offer is accepted. | Another buyer may take it. Hungry households may spend winter reserves before it arrives. |

At the next sailing, the port ruler dies. The city still owes safe passage. The deceased ruler's personal offer to house the foreign crew now needs the heir's assent. A newly crowned child might leave the decision to a regent. The test is whether changing **who owns a hull** changes how the next generation can bargain. A royal portrait and a new name alone cannot pass.

## What the repository can already do

Paths below are relative to `src/game/` unless qualified.

| Code at baseline | Boundary to respect |
| --- | --- |
| `alliances.ts` forms bilateral NPC pacts through known common enemies and mutual trust. It assigns armed residents to real relief while retaining a home guard. | A pact is not a league treasury, a player vote or a sea escort. Do not turn on an NPC loop for team 0 and silently commit the player's soldiers. |
| `domination.ts` tracks a particular subject hall, actual garrison, periodic wood obligations, carriers, unanswered protection, resistance and loss of control. | Keep coercion and a freely negotiated defense contract separate. A failed vote cannot transfer ownership. |
| `settlements/charters.ts`, `settlements/daughter.ts`, `settlements/runtime.ts` and `settlements/secession.ts` model different hall relationships and handle contested ownership. | A dependent town shares a political parent. An independent daughter city is another negotiating party. Use the existing validated handover for departures. |
| `dynasty.ts`, `rulersState.ts` and `rulersRuntime.ts` track people, a reigning line per society, heirs, fosterage, grudges, regencies and succession. `houses.ts` supplies faction preferences. | A dynastic person has a string identity. A physical unit has a numeric ID. Never equate them by name or assume an army's leader unit is its sovereign. Cross-check the active ruler and founding personality before applying ambitions. |
| `societyCivicRuntime.ts` handles proposals and `societyRelations.ts` directed knowledge. `tradeReservations.ts` removes reserved goods from spendable stock and tracks the reservation on a unit. | An accepted proposal is an obligation. Only the owner of a real transfer moves stock. A trade reservation already represents goods. Never debit them twice. |
| `civGenerator.ts` seeds beliefs. Kin diplomacy and expansion in `rulersRuntime.ts` and suggestions in `wonderSuggest.ts` already read faith. | A civilization's generated beliefs cannot stand in for every resident's affiliation, institutional land or freedom of worship. |

## Build in this order

### P1 • One escort, one promise

First support two parties, one route and a single voyage. Choose an actual crew and an existing laden carrier. Route and convoy availability must be known to the parties. If the current ship representation cannot follow and protect that carrier, begin with a land convoy and real walking guards. Do not substitute a probability bonus. Prove physical transit before offering a naval contract.

- Add one optional versioned agreements collection. Persist immutable signer references, authority (public, household or personal), beneficiary, scope, signing time, deadline in simulation seconds, terms, route and dispatch IDs, outstanding amount, shortfall rule, status and last processed receipt. Use stable society identity plus founding epoch when a vacant team slot can be reused.
- Offer through the existing council and trade views. Validate again on acceptance through the authoritative command path in `engineDispatch.ts`. Check ability to pay, hull, berth, provisions, permission, route and claims on each person. An invalid offer consumes nothing. Reserve only by the existing custody mechanism. New service reservations lock actor time and ship availability, not a second copy of cargo.
- Advance on dispatch, arrival, release, loss, dispute or expiry. Use evidence from `tradeFleet.ts`, `tradeLoading.ts`, `tradeCargo.ts` and `coastalTrade.ts`. Give each service leg a unique receipt. A guard arriving alone cannot certify a missing shipment. Define what counts as service before signing, including who bears losses. A partial delivery credits only received lots. Spoiled goods remain a recorded loss. Do not release an in-transit lot back to its origin on cancellation.
- AI bids compare forecast supplies after travel and spoilage, crew time lost, the home defense floor and the best known alternative. A society may decline a lucrative escort if its own harvest is exposed. Use its observations and prior receipts. Give all parties the same prices, custody checks, deadlines and recourse. Test a deal completed entirely between rivals.
- Review only contracts touched by an event or due now. Archive completed receipts into the bounded chronicle after reconciliation. Validate references on decode and reject duplicate receipts. Missing parties suspend new dispatch pending review. Preserve any goods already moving. Missing agreement data in an old save creates no retroactive obligation.

### P2 • A league that can turn into an empire

After repeated safe voyages, let the three councils propose common protection. In the Council show three seats, who furnished a ship, who sent goods, where the fleet actually rests and what the next voyage requires. Members choose a patrol route and appoint a commander with a term. A row saying a member paid must jump to the actual receipt.

Start with one town, one vote, recorded quorum and a known exit date. An absent messenger cannot vote. If the vote fails, existing voyages finish on signed terms. Let towns commute service into delivered supplies. The recipient must build and maintain ships normally. Dependence rises organically as fewer towns keep their own ships. Track patrol hours delivered and losses by route. A member whose quay went unprotected can demand another captain, suspend its next contribution, leave under the charter or seek a rival guarantor. Physical coercion invokes domination with its normal leverage and costs. No automatic conversion to empire.

### P3 • Families with something to lose

Start with a named boat-owning family and a landholding household. Record household ID, members, legal title to individual vessels or parcels, public office, recorded favors, liabilities, claimants and evidence of succession. One asset has one title and a separate current custodian. A merchant can lease the ruler a boat without giving it away. Support a shared family history without giving every citizen a daily political AI pass.

At inheritance resolve the legal holder once, independently of commander and ship location. Public debt follows the polity, household debt its estate, personal favors lapse or require explicit renewal. Keep a minor's property under a regent's stewardship. A foreign marriage changes relationships and eligibility. An actual disputed estate and a recognized law are required for a claim. Avoid issuing public orders on the strength of a family tie.

Build intrigue from observed actions. A creditor funds a claimant with goods it can spare, a commander withholds named followers, the incumbent bargains with offices or convenes a vote. Show a gathering at the hall and missing patrols before an attempted coup. Stage dissent, negotiation, defection and settlement through existing unrest and control rules. A failed coup leaves real vacancies and grievances. Someone must pay for the next patrol.

| Later form | Controlling rule to implement | Proof in play |
| --- | --- | --- |
| Commercial league or merchant republic | A harbor concession has a term and capacity. The constitution defines who elects officers. | An incoming owner can deny renewal, rerouting cargo. |
| Confederation or federation | Members retain local command. Only ratified authorities can tax or levy centrally. | A rejected levy leaves the national convoy shorthanded. |
| Protectorate, client throne or vassal | Distinguish defense duty, succession approval and service tenure. | A denied heir disputes authority while the subject's garrison still holds the gate. |
| Personal union | Share a ruler reference across two seats, retain separate stores and succession laws. | One death separates the crowns without moving a single warehouse. |
| Province or overseas dependency | Delegate local construction and collection. Require real routes to remit goods. | A blockade interrupts revenue and changes local bargaining power. |

### P4 • The merchants ask for land

The player's approval of foreign religions supersedes the earlier exclusion in design principle 9. Preserve the ban on supernatural effects. Let travelers request a shared courtyard for a seasonal observance, a permanent plot or access to family burial ground. The exact point on the map matters. An unused hillside costs a longer walk. A waterfront plot competes with a warehouse. Shared use requires a real calendar slot. A land grant alone cannot construct a shrine.

Record voluntary household affiliations, local congregations, host building, title or lease, visitor capacity, obligations, calendar, permitted activities and actual donations. Membership may be mixed or absent. New residents retain ties. Conversion requires an individual decision after sustained relationships, including the choice to leave. Pilgrims consume supplies and travel on available routes. Existing festivals in `governance.ts` must draw once from the same event budget. Sanctuary disputes involve actual people, hosts and laws. If rulers suppress gatherings, show displaced households, lost patrons and diplomatic objections. Link consequences to that policy and local relationships. Never assign health, loyalty or ability by belief.

## Presentation and playtest gates

Keep terms in the existing Council and trading panels. In the world show an escort physically joining the route, an empty mooring when it leaves, the merchant family's earned sail pattern and courtyard benches being set out. Restrict rich pigments to acquired materials. A rope pull and oar rhythm acknowledge departure. Reserve a full illustrated moment and a variation on the home theme for the first league signing or disputed succession. Briefly show the old and new seals beside the affected ship. Ensure keyboard dismissal, readable motion-free presentation, mute parity and no overlap at 1280×720.

Group alerts by obligation and voyage. One useful warning reads “The escort is still fishing. Grain leaves at dusk.” Offer **Find crew**, **Renegotiate** and the stated consequence of waiting. Camera jumps respect explored terrain. Log who promised what, who received it and who witnessed a breach in `src/ui/hearth/journalPanel.tsx`. Show a rumor as unconfirmed until corroborated. Do not repeat announcements on load.

1. Run the current `scripts/alliances.test.mjs`, `domination-native.test.mjs`, `rulers-long-save.test.mjs`, `rulers-tribute-lapse.test.mjs` and settlement ownership tests. Add fixtures for simultaneous bids, missing guards, capture, an officer dying during delivery, late arrival, a second receipt and reload halfway through unloading. Assert stock, actor exclusivity and political ownership.
2. Test claimant succession with a child, a deceased guardian and two polities inheriting differently. Confirm the surviving ruler has only one identity. A refused charter cannot create a free ship, new town, debt or troop.
3. Play the three roles in rotation with the same weather. Ask a tester to point at the fleet, name who controls it and predict who bears a failed voyage. Replay with a different captain. If the outcome and next decision are unchanged, fix the incentives.
4. Test the courtyard request with a shared lease, competing owner and blocked procession path. Count actual worker time, visits, food, gifts and lost frontage. A player should see the new community without opening its dossier.

## Historical basis and limits

- [Thucydides 1.96](https://beta.perseus.tufts.edu/urn%3Acts%3AgreekLit%3Atlg0003.tlg001.perseus-eng6/chapter%3A1.96/) and [1.99](https://beta.perseus.tufts.edu/urn%3Acts%3AgreekLit%3Atlg0003.tlg001.perseus-eng6/chapter%3A1.99/) in the Tufts Perseus collection describe mixed contributions, arrears and Athenian naval concentration. These motivate changing ownership of actual ships. The proposed voting rules are design choices.
- [Athenian decree IG II³ 1 337, 333/2 BCE](https://www.atticinscriptions.com/inscription/IGII31/337) records the Kitians' sanctuary request and an Egyptian precedent. [University of Liverpool study, p. 59](https://livrepository.liverpool.ac.uk/3174442/1/490806.pdf#page=59) discusses worship abroad. A specific land negotiation is stronger material for a scene than a civilization-wide tolerance score.
- [Benzell and Cooke, *A Network of Thrones*, MIT-hosted working paper](https://ide.mit.edu/wp-content/uploads/2018/05/Network-of-Thrones-Benzell-and-Cooke-5-19-2018.pdf) studies dynastic kinship and interstate conflict. The design keeps an alliance, a marriage and a property claim individually contestable. No historical probability is copied into the game.
