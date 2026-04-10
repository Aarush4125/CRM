import pandas as pd
import random

def generate_sales_reps(num_reps=20):
    territories = ['North America', 'EMEA', 'APAC', 'LATAM', 'Global']
    experience_levels = ['Junior', 'Senior', 'Principal']
    
    rep_data = []
    for i in range(num_reps):
        rep_data.append({
            'rep_id': i,
            'rep_name': f"Rep_{i}",
            'territory': random.choice(territories),
            'experience_level': random.choice(experience_levels),
            'closing_skill_modifier': random.uniform(0.7, 1.3) # Hidden variable
        })
    
    df = pd.DataFrame(rep_data)
    return df

if __name__ == "__main__":
    reps_df = generate_sales_reps()
    reps_df.to_csv('sales_reps.csv', index=False)
    print(f"Generated {len(reps_df)} sales representatives.")
