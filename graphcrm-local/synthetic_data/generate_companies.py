import pandas as pd
import numpy as np
import random

def generate_companies(num_companies=500):
    industries = ['SaaS', 'FinTech', 'HealthTech', 'E-commerce', 'Manufacturing', 'Cybersecurity']
    locations = ['San Francisco, CA', 'New York, NY', 'London, UK', 'Berlin, DE', 'Austin, TX', 'Remote']
    tech_stacks = ['AWS, React, Python', 'Azure, .NET, SQL', 'GCP, Go, Kubernetes', 'On-prem, Java, Oracle']
    
    company_data = []
    
    for i in range(num_companies):
        # Power Law distribution for company size
        size_category = np.random.choice(['Small', 'Medium', 'Large', 'Enterprise'], p=[0.5, 0.3, 0.15, 0.05])
        if size_category == 'Small':
            size = random.randint(10, 50)
            revenue = random.randint(1, 5) * 1_000_000
        elif size_category == 'Medium':
            size = random.randint(51, 200)
            revenue = random.randint(5, 20) * 1_000_000
        elif size_category == 'Large':
            size = random.randint(201, 1000)
            revenue = random.randint(20, 100) * 1_000_000
        else:
            size = random.randint(1001, 10000)
            revenue = random.randint(100, 1000) * 1_000_000

        company_data.append({
            'company_id': i,
            'company_name': f"Company_{i}",
            'industry': random.choice(industries),
            'company_size': size,
            'location': random.choice(locations),
            'revenue_estimate': revenue,
            'tech_stack': random.choice(tech_stacks),
            'base_interest_score': random.uniform(0.1, 0.5) # Latent variable for GNN patterns
        })
    
    df = pd.DataFrame(company_data)
    return df

if __name__ == "__main__":
    companies_df = generate_companies()
    companies_df.to_csv('companies.csv', index=False)
    print(f"Generated {len(companies_df)} companies.")
