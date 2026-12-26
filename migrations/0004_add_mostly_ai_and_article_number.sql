-- The applicant's own answer: do they think AI wrote 80% or more of the post?
-- 1 = yes, 0 = the box was left empty, NULL = submitted before the question existed
ALTER TABLE submissions ADD COLUMN mostly_ai INTEGER CHECK (mostly_ai IN (0, 1));

-- Which post of the year this was among everyone's when it was submitted. Never recounted.
ALTER TABLE submissions ADD COLUMN article_number INTEGER;
