// These fictional situations use approximate public landmarks, never private addresses.
// Service | priority | public place | lat | lon | subject | observation | outcome | optional artwork
export const services = {
  roads: 'Roads & Sidewalks', water: 'Water & Plumbing', waste: 'Sanitation & Waste',
  lights: 'Street Lighting', parks: 'Parks & Recreation', safety: 'Public Safety',
};

export const pending = [
  'roads|HIGH|Deccan Gymkhana bus stop, Pune|18.5165|73.8419|Deep pothole beside the bus bay|A deep pothole beside the bus bay catches scooter wheels. Buses are pulling out into the next lane to avoid it.||pothole',
  'roads|HIGH|Deccan Gymkhana bus stop, Pune|18.5166|73.8420|Pothole beside the bus bay|A deep pothole beside the bus bay catches scooter wheels. Buses pull into the next lane to avoid the hole.',
  'lights|MEDIUM|JM Road, Pune|18.5228|73.8496|Lamp out above the pedestrian crossing|The crossing goes dark after sunset. The adjacent shop signs are the only light for people waiting to cross.||lamp',
  'waste|MEDIUM|Shivajinagar market, Bengaluru|12.9839|77.6040|Market bins overflowing onto the walkway|Cardboard and food wrappers have spread out from the bins near the entrance and block the kerb ramp.||bin',
  'water|HIGH|Dadar station west entrance, Mumbai|19.0185|72.8423|Water bubbling through the asphalt|Clear water has been coming through a crack in the road since morning. The wet patch is widening towards the taxi queue.||leak',
  'parks|MEDIUM|Kamala Nehru Park, Pune|18.5129|73.8345|Fallen branch blocks the walking loop|A branch is lying across the paved path. People with pushchairs have to turn around at the bend.||branch',
  'safety|HIGH|Esplanade tram stop, Kolkata|22.5656|88.3518|Loose guardrail at the tram stop|One end of the queue rail swings into the boarding area when passengers lean against it.',
  'water|LOW|Gandhi Maidan, Patna|25.6207|85.1450|Drinking tap will not shut fully|The tap by the walking track keeps dripping into the basin after the handle is turned off.',
  'roads|MEDIUM|Law Garden, Ahmedabad|23.0265|72.5592|Raised paving slabs by the entrance|Two slabs jut out of the path. The edge is hard to see when walking towards the evening stalls.',
  'waste|LOW|Marina Beach promenade, Chennai|13.0493|80.2826|Plastic litter caught in drain grates|Bottles and snack packets have collected under the benches and against the surface drains.',
];

export const working = [
  'parks|MEDIUM|Saras Baug, Pune|18.5014|73.8528|Branch down on the garden path|A large branch covers most of the walking path after the wind. The muddy verge is difficult to cross.||branch',
  'roads|HIGH|Swargate junction, Pune|18.5018|73.8636|Pothole in the turning lane|The edge of the hole is breaking away under bus tyres. Two-wheelers swerve towards the crossing.||pothole',
  'lights|MEDIUM|Ulsoor Lake, Bengaluru|12.9829|77.6202|Streetlight dark beside the lake path|The pole nearest the bend has been dark for three evenings. The other lamps along this stretch are working.||lamp',
  'waste|HIGH|Tulshibaug market, Pune|18.5131|73.8558|Rubbish piling up by the market gate|Overflow from the collection bin is covering the footpath and attracting stray dogs near the gate.||bin',
  'water|HIGH|Hussain Sagar, Hyderabad|17.4239|78.4738|Leak under the lakeside service lane|Water seeps through the road surface and runs into the walking lane. The patch has grown since yesterday.||leak',
  'safety|HIGH|Hawa Mahal Road, Jaipur|26.9239|75.8267|Open utility pit by the pedestrian barrier|A cover is missing beside the barrier. A temporary cone has fallen into the opening.',
  'parks|LOW|Bandra Bandstand, Mumbai|19.0467|72.8198|Loose seat boards on the promenade|The centre boards of a bench shift when someone sits down. Two fixing bolts appear to be missing.',
  'roads|MEDIUM|Commercial Street, Bengaluru|12.9820|77.6081|Footpath has sunk beside a drain|Rainwater collects in a dip spanning the width of the footpath. Pedestrians are using the carriageway.',
  'water|MEDIUM|Lal Darwaja bus terminus, Ahmedabad|23.0255|72.5812|Public standpipe leaking at the base|A steady trickle from the base has made the waiting area slippery even when the tap is closed.',
  'lights|HIGH|Fergusson College Road, Pune|18.5240|73.8410|Crossing lights cut out after dusk|The pedestrian refuge is dark during the evening rush. Both poles switch off shortly after turning on.|Replaced the timer and tested both lamps.',
  'waste|MEDIUM|Russell Market, Bengaluru|12.9858|77.6041|Missed collection behind vegetable stalls|Leaf waste and spoiled produce are still in the designated collection bay after two scheduled pickups.',
  'parks|LOW|Elliot’s Beach, Chennai|12.9998|80.2701|Sand covering the exercise area|Windblown sand is jamming the pedals on two outdoor exercise machines and covering the safety surface.',
  'roads|HIGH|Charminar approach, Hyderabad|17.3615|78.4746|Temporary road patch sinking again|A trench patch has settled below the adjoining surface. Autos scrape the raised edge on the turn.|Filled the trench and compacted the top layer.',
  'safety|MEDIUM|Kankaria Lake, Ahmedabad|23.0061|72.6027|Reflective strips missing on bollards|Three bollards at the path entrance are difficult to spot after dark because their strips have peeled away.',
  'lights|LOW|Central Park, Jaipur|26.9046|75.8073|Lamp stays on through the afternoon|The park perimeter lamp opposite the cycle stand remains on in full sunlight.',
  'waste|HIGH|Dadar flower market, Mumbai|19.0181|72.8408|Flower waste blocking storm inlet|Discarded stems and wrapping are packed into the inlet. The first rain left standing water in the lane.',
  'water|LOW|Chandni Chowk, Delhi|28.6562|77.2303|Dry drinking water point|The dispenser near the seating bay has no flow. The adjacent handwash outlet still works.',
  'roads|MEDIUM|Park Street, Kolkata|22.5524|88.3526|Broken kerb ramp at zebra crossing|The concrete lip has crumbled and leaves a step between the ramp and road surface.',
];

export const finished = [
  'parks|LOW|Vetal Tekdi public trail, Pune|18.5262|73.8153|Overgrowth blocking the hill access track|The edge of the unpaved track is overgrown. Loose soil and vegetation have narrowed the usable route.|Cleared vegetation and debris and graded the access track.|track',
  'lights|HIGH|Shaniwar Wada approach, Pune|18.5196|73.8553|Entrance lamp fails after sunset|The streetlight on the approach road stays dark. The pavement edge is almost invisible at night.|Changed the lamp driver and checked the evening circuit.|lamp',
  'roads|HIGH|Kothrud depot, Pune|18.5082|73.8084|Broken surface outside depot exit|A deep pothole in the exit lane throws two-wheelers off balance as buses leave the depot.|Cut out loose asphalt and compacted a new patch.|pothole',
  'water|MEDIUM|Jayanagar shopping complex, Bengaluru|12.9295|77.5835|Leaking public tap by cycle parking|Water runs from the handle even after the tap is closed and forms a puddle under the parked cycles.|Replaced the washer and tightened the spindle.',
  'waste|MEDIUM|Marine Drive, Mumbai|18.9439|72.8234|Litter spreading from an overflowing bin|The bin is full and loose food containers have spilled onto the promenade.|Emptied the bin and swept the surrounding path.|bin',
  'safety|HIGH|Kashmere Gate ISBT, Delhi|28.6675|77.2282|Loose drain cover by the bus entrance|The metal cover tilts under a passing foot and exposes a gap beside the passenger queue.|Fitted a locking cover and tested the seating.',
  'parks|MEDIUM|Cubbon Park, Bengaluru|12.9763|77.5929|Storm branch across jogging path|A broken branch lies across the path near the lawns. Joggers are stepping over it in low light.|Removed the branch and inspected the remaining canopy.|branch',
  'water|HIGH|Koregaon Park main road, Pune|18.5366|73.8942|Water rising from cracked road surface|Water has been running across the lane since the morning supply resumed. The shoulder is beginning to erode.|Repaired a split supply joint and restored the road surface.|leak',
  'lights|LOW|Victoria Memorial perimeter, Kolkata|22.5449|88.3426|Lights come on too early|The row of streetlights at the garden boundary switches on several hours before dusk.|Calibrated the light sensor.',
  'roads|MEDIUM|Anna Nagar Tower Park, Chennai|13.0868|80.2154|Uneven tiles on the approach path|Loose tiles rock underfoot near the park gate. One tile has lifted at the corner.|Reset loose tiles on a level base.',
  'parks|LOW|Lodhi Garden, Delhi|28.5931|77.2197|Damaged bench beside the rose garden|The back support of a public bench has separated from its frame.|Replaced the backrest and checked the anchors.',
  'water|MEDIUM|Bapu Bazaar, Jaipur|26.9158|75.8221|Public wash basin drains slowly|The basin near the market entrance backs up after a few uses and spills onto the paving.|Cleared the waste trap and tested the drain.',
  'waste|HIGH|Mahatma Phule Mandai, Pune|18.5119|73.8563|Wet waste left at collection point|Vegetable waste left after closing is attracting flies around the market entrance.|Removed wet waste and washed the collection point.',
  'safety|MEDIUM|Sabarmati Riverfront, Ahmedabad|23.0324|72.5729|Unstable handrail on riverfront stairs|The lowest section of railing moves away from the steps when held.|Replaced the base fasteners and tested the rail.',
  'roads|LOW|Juhu Beach entrance, Mumbai|19.0972|72.8265|Faded pedestrian crossing markings|Only small sections of white paint remain on the road at the beach entrance.|Repainted the crossing with reflective road paint.',
  'lights|MEDIUM|Tank Bund, Hyderabad|17.4233|78.4860|Two lamps flicker along the walkway|The lights blink repeatedly once the evening lighting cycle begins.|Renewed a loose connection and tested both fittings.',
  'parks|HIGH|People’s Plaza, Hyderabad|17.4326|78.4678|Sharp edge on broken park fence|A broken section of wire mesh sticks out at child height on the walking route.|Removed the broken panel and secured a replacement.',
  'water|LOW|Bengaluru City railway station forecourt, Bengaluru|12.9783|77.5695|Tap handle missing at water kiosk|The outlet cannot be opened without a tool because the knob is missing.|Installed a new handle and checked the flow.',
];

export const rejected = [
  'roads|MEDIUM|Pune railway station forecourt, Pune|18.5285|73.8742|Loose paving by the drop-off lane|A paving block is missing next to the taxi waiting area.|Forwarded to the station estate team outside municipal jurisdiction.',
  'parks|LOW|Nehru Park, Delhi|28.5892|77.1890|Closed lawn near the walking loop|The lawn is fenced off even in the morning. Can the entrance be reopened?|Scheduled turf restoration with a posted reopening date.',
  'lights|MEDIUM|Brigade Road, Bengaluru|12.9736|77.6074|Dark sign above shopping arcade|The illuminated arcade sign facing the public road no longer lights up.|This sign belongs to the arcade operator rather than street lighting.',
  'safety|LOW|Colaba Causeway, Mumbai|18.9220|72.8317|Temporary barrier outside market|A barrier along the kerb narrows the walking route near a delivery bay.|Inspected a permitted traffic diversion with an accessible bypass.',
];
