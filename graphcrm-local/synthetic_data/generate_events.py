import pandas as pd
import numpy as np
import random
from datetime import datetime, timedelta

def generate_events(num_events=100):
    event_types = ['Webinar', 'Conference', 'Workshop', 'Roundtable', 'Demo Day']
    topics = ['AI in Business', 'Scaling SaaS', 'Cybersecurity Trends', 'Future of FinTech', 'Cloud Migration']
    
    event_data = []
    date_base = datetime.now() - timedelta(days=365)
    
    for i in range(num_events):
        event_type = random.choice(event_types)
        
        # Capacity based on type
        if event_type == 'Conference':
            capacity = random.randint(500, 2000)
        elif event_type == 'Webinar':
            capacity = random.randint(100, 500)
        else:
            capacity = random.randint(20, 100)

        event_data.append({
            'event_id': i,
            'event_name': f"{random.choice(topics)} {event_type}",
            'event_type': event_type,
            'topic': random.choice(topics),
            'date': (date_base + timedelta(days=random.randint(0, 365))).strftime('%Y-%m-%d'),
            'capacity': capacity,
            'impact_score': random.uniform(0.8, 2.0) # Hidden variable: how much this event helps conversion
        })
    
    df = pd.DataFrame(event_data)
    return df

if __name__ == "__main__":
    events_df = generate_events()
    events_df.to_csv('events.csv', index=False)
    print(f"Generated {len(events_df)} events.")
