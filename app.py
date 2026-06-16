from flask import Flask, jsonify, render_template
import urllib.request
import xml.etree.ElementTree as ET
import re

app = Flask(__name__)

def clean_html(html_str):
    # Remove HTML tags
    text = re.sub(r'<[^>]+>', '', html_str)
    # Replace common HTML entities
    text = text.replace('&nbsp;', ' ')
    text = text.replace('&amp;', '&')
    text = text.replace('&lt;', '<')
    text = text.replace('&gt;', '>')
    text = text.replace('&quot;', '"')
    text = text.replace('&#39;', "'")
    # Normalize whitespace
    text = re.sub(r'\s+', ' ', text).strip()
    return text

def parse_feed(xml_content):
    namespaces = {'atom': 'http://www.w3.org/2005/Atom'}
    root = ET.fromstring(xml_content)
    
    entries = []
    for entry in root.findall('atom:entry', namespaces):
        title_elem = entry.find('atom:title', namespaces)
        title = title_elem.text if title_elem is not None else 'Unknown Date'
        
        updated_elem = entry.find('atom:updated', namespaces)
        updated = updated_elem.text if updated_elem is not None else ''
        
        link_elem = entry.find("atom:link[@rel='alternate']", namespaces)
        link = link_elem.attrib['href'] if link_elem is not None else ''
        
        content_elem = entry.find('atom:content', namespaces)
        content_html = content_elem.text if content_elem is not None else ''
        
        updates = []
        # Split content by <h3> headers
        h3_pattern = re.compile(r'<h3>(.*?)</h3>(.*?)(?=<h3>|$)', re.DOTALL)
        matches = h3_pattern.findall(content_html)
        
        if not matches:
            updates.append({
                'type': 'General',
                'description': content_html,
                'text_content': clean_html(content_html)
            })
        else:
            for match in matches:
                update_type = match[0].strip()
                update_html = match[1].strip()
                updates.append({
                    'type': update_type,
                    'description': update_html,
                    'text_content': clean_html(update_html)
                })
        
        entries.append({
            'date': title,
            'updated': updated,
            'link': link,
            'updates': updates
        })
    return entries

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/release-notes')
def get_release_notes():
    url = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
    try:
        req = urllib.request.Request(
            url, 
            headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}
        )
        with urllib.request.urlopen(req, timeout=10) as response:
            xml_content = response.read()
        
        notes = parse_feed(xml_content)
        return jsonify({'success': True, 'data': notes})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

if __name__ == '__main__':
    app.run(host='127.0.0.1', port=5000, debug=True)
