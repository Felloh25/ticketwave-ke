-- TicketWave KE: take events that are not in Kenya off the site.
-- Run in Supabase: SQL Editor -> New query -> paste -> Run.
-- Nothing is deleted — they are set to 'rejected' (re-approve from Admin if needed).
update public.events
set status = 'rejected'
where status = 'approved'
  and (
       location ~* ',\s*(AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY)\M'
    or (title || ' ' || location) ~* '\m(usa|united states|phoenix|arizona|texas|california|florida|new york|los angeles|chicago|houston|atlanta|seattle|london|toronto|dubai|lagos|accra|kampala|kigali|johannesburg)\M'
  )
returning id, title, location;
