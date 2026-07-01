import os
import re
import time
import urllib.request
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

# Feed URL
FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

# In-memory cache
cache = {
    "data": None,
    "last_fetched": 0,
    "ttl": 300  # 5 minutes cache TTL
}

def parse_release_html(html_content):
    if not html_content:
        return []
    
    # Extract sections starting with <h3>...</h3>
    pattern = re.compile(r'<h3>(.*?)</h3>(.*?)(?=<h3>|$)', re.DOTALL | re.IGNORECASE)
    matches = pattern.findall(html_content)
    
    items = []
    for match in matches:
        item_type = match[0].strip()
        item_html = match[1].strip()
        # Clean HTML tags for plain text representation
        item_text = re.sub(r'<[^>]+>', '', item_html).strip()
        item_text = re.sub(r'\s+', ' ', item_text)
        
        items.append({
            'type': item_type,
            'html': item_html,
            'text': item_text
        })
        
    if not items:
        # Fallback if no <h3> tags are present
        plain_text = re.sub(r'<[^>]+>', '', html_content).strip()
        plain_text = re.sub(r'\s+', ' ', plain_text)
        items.append({
            'type': 'Update',
            'html': html_content,
            'text': plain_text
        })
        
    return items

def fetch_and_parse_feed(force=False):
    now = time.time()
    
    # Check if cache is still valid
    if not force and cache["data"] is not None and (now - cache["last_fetched"]) < cache["ttl"]:
        return cache["data"], False  # Returned from cache
    
    # Fetch from Google Cloud feeds
    try:
        req = urllib.request.Request(
            FEED_URL, 
            headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'}
        )
        with urllib.request.urlopen(req, timeout=10) as response:
            xml_data = response.read()
            
        root = ET.fromstring(xml_data)
        ns = {'atom': 'http://www.w3.org/2005/Atom'}
        entries = root.findall('atom:entry', ns)
        
        parsed_entries = []
        for entry in entries:
            title = entry.find('atom:title', ns).text
            updated_raw = entry.find('atom:updated', ns).text
            link_elem = entry.find('atom:link', ns)
            link = link_elem.attrib.get('href') if link_elem is not None else ""
            content_html = entry.find('atom:content', ns).text
            
            sub_items = parse_release_html(content_html)
            
            # Format update date nicely (title is already the date, like "June 30, 2026")
            parsed_entries.append({
                'id': entry.find('atom:id', ns).text,
                'date': title,
                'updated_raw': updated_raw,
                'link': link,
                'items': sub_items
            })
            
        cache["data"] = parsed_entries
        cache["last_fetched"] = now
        return parsed_entries, True  # Freshly fetched
        
    except Exception as e:
        # If fetch fails but we have cached data, fallback to cache
        if cache["data"] is not None:
            return cache["data"], False
        raise e

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    try:
        releases, is_fresh = fetch_and_parse_feed(force=force_refresh)
        return jsonify({
            'success': True,
            'data': releases,
            'is_fresh': is_fresh,
            'last_fetched': time.strftime('%Y-%m-%d %H:%M:%S', time.localtime(cache['last_fetched']))
        })
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

if __name__ == '__main__':
    app.run(debug=True, host='127.0.0.1', port=5000)
