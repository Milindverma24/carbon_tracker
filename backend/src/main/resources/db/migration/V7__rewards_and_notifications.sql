-- V7: Richer reward system (badge metadata + new badges) and per-user email preference.

-- Badge presentation and scoring metadata
ALTER TABLE badges ADD COLUMN IF NOT EXISTS icon VARCHAR(50) NOT NULL DEFAULT 'award';
ALTER TABLE badges ADD COLUMN IF NOT EXISTS points INT NOT NULL DEFAULT 50;
ALTER TABLE badges ADD COLUMN IF NOT EXISTS tier VARCHAR(20) NOT NULL DEFAULT 'BRONZE';
ALTER TABLE badges ADD COLUMN IF NOT EXISTS sort_order INT NOT NULL DEFAULT 0;

-- Existing badges: clearer copy + metadata.
-- "Kg Saved" badges now measure CO2e avoided by choosing lower-carbon options
-- (e.g. train instead of a petrol car), which can't be gamed by simply not logging.
UPDATE badges SET description = 'Log something every day for a week',
                  icon = 'flame', points = 75, tier = 'SILVER', sort_order = 30
 WHERE name = '7 Day Streak';
UPDATE badges SET description = 'Log something every day for 30 days',
                  icon = 'flame', points = 250, tier = 'GOLD', sort_order = 40
 WHERE name = '30 Day Streak';
UPDATE badges SET description = 'Complete your first reduction goal',
                  icon = 'target', points = 100, tier = 'SILVER', sort_order = 150
 WHERE name = 'First Goal';
UPDATE badges SET description = 'Avoid 10 kg CO₂e by choosing lower-carbon options',
                  icon = 'trending-down', points = 40, tier = 'BRONZE', sort_order = 110
 WHERE name = '10 Kg Saved';
UPDATE badges SET description = 'Avoid 25 kg CO₂e by choosing lower-carbon options',
                  icon = 'trending-down', points = 80, tier = 'BRONZE', sort_order = 120
 WHERE name = '25 Kg Saved';
UPDATE badges SET description = 'Avoid 50 kg CO₂e by choosing lower-carbon options',
                  icon = 'trending-down', points = 120, tier = 'SILVER', sort_order = 130
 WHERE name = '50 Kg Saved';

INSERT INTO badges (name, description, trigger_type, threshold, icon, points, tier, sort_order) VALUES
('First Entry',     'Log your first activity',                              'ACTIVITIES_LOGGED',  1,   'sprout',        20,  'BRONZE', 10),
('Three in a Row',  'Log something three days in a row',                    'STREAK_DAYS',        3,   'flame',         30,  'BRONZE', 20),
('Habit Builder',   'Log 25 activities',                                    'ACTIVITIES_LOGGED',  25,  'notebook',      50,  'BRONZE', 50),
('Steady Tracker',  'Log 100 activities',                                   'ACTIVITIES_LOGGED',  100, 'notebook',      150, 'SILVER', 60),
('Green Commuter',  'Take 10 trips by bus, train or electric car',          'GREEN_TRIPS',        10,  'bus',           60,  'BRONZE', 70),
('Transit Regular', 'Take 50 trips by bus, train or electric car',          'GREEN_TRIPS',        50,  'bus',           150, 'SILVER', 80),
('Plant Forward',   'Eat 10 vegetarian or vegan meals',                     'PLANT_BASED_MEALS',  10,  'leaf',          50,  'BRONZE', 90),
('Plant Powered',   'Eat 50 vegetarian or vegan meals',                     'PLANT_BASED_MEALS',  50,  'leaf',          150, 'SILVER', 100),
('100 Kg Saved',    'Avoid 100 kg CO₂e by choosing lower-carbon options',   'CARBON_SAVED',       100, 'trending-down', 200, 'GOLD',   140),
('Goal Getter',     'Complete three reduction goals',                       'GOAL_COMPLETED',     3,   'target',        200, 'GOLD',   160)
ON CONFLICT (name) DO NOTHING;

-- Lets users opt out of reminder, digest and badge emails (password reset is always sent)
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_notifications BOOLEAN NOT NULL DEFAULT TRUE;

CREATE INDEX IF NOT EXISTS idx_user_badges_awarded_at ON user_badges(awarded_at);
CREATE INDEX IF NOT EXISTS idx_activity_logs_log_date ON activity_logs(log_date);
