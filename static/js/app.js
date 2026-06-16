document.addEventListener('DOMContentLoaded', () => {
    // State Variables
    let allReleaseNotes = [];
    let activeFilter = 'all';
    let searchQuery = '';
    
    // UI Elements
    const refreshBtn = document.getElementById('refresh-btn');
    const refreshIcon = document.getElementById('refresh-icon');
    const searchInput = document.getElementById('search-input');
    const clearSearchBtn = document.getElementById('clear-search');
    const typeFilters = document.getElementById('type-filters');
    const skeletonLoader = document.getElementById('skeleton-loader');
    const feedContainer = document.getElementById('feed-container');
    const emptyState = document.getElementById('empty-state');
    const resetFiltersBtn = document.getElementById('reset-filters-btn');
    const statusMessage = document.getElementById('status-message');
    
    // Stats Elements
    const statTotalNotes = document.getElementById('stat-total-notes');
    const statLastUpdate = document.getElementById('stat-last-update');
    const countAll = document.getElementById('count-all');
    const countFeature = document.getElementById('count-feature');
    const countIssue = document.getElementById('count-issue');
    const countDeprecation = document.getElementById('count-deprecation');
    const countGeneral = document.getElementById('count-general');
    
    // Modal Elements
    const tweetModal = document.getElementById('tweet-modal');
    const tweetTextarea = document.getElementById('tweet-textarea');
    const charCount = document.getElementById('char-count');
    const progressCircle = document.getElementById('progress-circle');
    const closeModalBtn = document.getElementById('close-modal-btn');
    const publishTweetBtn = document.getElementById('publish-tweet-btn');
    const tweetTimeBadge = document.getElementById('tweet-time-badge');
    
    // Progress Ring Calculations
    const radius = 9;
    const circumference = 2 * Math.PI * radius;
    if (progressCircle) {
        progressCircle.style.strokeDasharray = `${circumference} ${circumference}`;
        progressCircle.style.strokeDashoffset = circumference;
    }

    // Init App
    loadReleaseNotes();

    // Event Listeners
    refreshBtn.addEventListener('click', loadReleaseNotes);
    
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.toLowerCase().trim();
        clearSearchBtn.style.display = searchQuery.length > 0 ? 'flex' : 'none';
        filterAndRender();
    });
    
    clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        clearSearchBtn.style.display = 'none';
        searchInput.focus();
        filterAndRender();
    });

    typeFilters.addEventListener('click', (e) => {
        const targetButton = e.target.closest('.filter-pill');
        if (!targetButton) return;
        
        // Remove active class from all pills
        document.querySelectorAll('.filter-pill').forEach(btn => btn.classList.remove('active'));
        
        // Add active class to clicked pill
        targetButton.classList.add('active');
        activeFilter = targetButton.getAttribute('data-type');
        
        filterAndRender();
    });

    resetFiltersBtn.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        clearSearchBtn.style.display = 'none';
        
        document.querySelectorAll('.filter-pill').forEach(btn => btn.classList.remove('active'));
        document.querySelector('.filter-pill[data-type="all"]').classList.add('active');
        activeFilter = 'all';
        
        filterAndRender();
    });

    // Close Modal Event Listeners
    closeModalBtn.addEventListener('click', closeTweetModal);
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) closeTweetModal();
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && tweetModal.style.display === 'flex') {
            closeTweetModal();
        }
    });

    // Textarea Input Event Listener
    tweetTextarea.addEventListener('input', updateCharCount);

    // Fetch Release Notes
    async function loadReleaseNotes() {
        setLoadingState(true);
        showStatus(null);
        
        try {
            const response = await fetch('/api/release-notes');
            const result = await response.json();
            
            if (result.success && result.data) {
                allReleaseNotes = result.data;
                calculateStats(allReleaseNotes);
                filterAndRender();
                showStatus('Release notes updated successfully!', 'success');
            } else {
                throw new Error(result.error || 'Failed to fetch release notes.');
            }
        } catch (error) {
            console.error(error);
            showStatus(`Error loading release notes: ${error.message}`, 'error');
            setEmptyState(true);
        } finally {
            setLoadingState(false);
        }
    }

    // Set Loading State UI
    function setLoadingState(isLoading) {
        if (isLoading) {
            refreshIcon.classList.add('spinning');
            refreshBtn.disabled = true;
            skeletonLoader.style.display = 'block';
            feedContainer.style.display = 'none';
            emptyState.style.display = 'none';
        } else {
            refreshIcon.classList.remove('spinning');
            refreshBtn.disabled = false;
            skeletonLoader.style.display = 'none';
        }
    }

    // Show top banner status message
    function showStatus(msg, type = 'success') {
        if (!msg) {
            statusMessage.style.display = 'none';
            return;
        }
        
        statusMessage.textContent = msg;
        statusMessage.className = `status-message ${type}`;
        statusMessage.style.display = 'flex';
        
        // Auto hide after 5 seconds if success
        if (type === 'success') {
            setTimeout(() => {
                if (statusMessage.textContent === msg) {
                    statusMessage.style.display = 'none';
                }
            }, 5000);
        }
    }

    // Calculate sidebar stats and counts
    function calculateStats(notes) {
        let totalCount = 0;
        let featureCount = 0;
        let issueCount = 0;
        let deprecationCount = 0;
        let generalCount = 0;
        let latestDate = '-';

        if (notes.length > 0) {
            latestDate = notes[0].date;
            
            notes.forEach(entry => {
                entry.updates.forEach(update => {
                    totalCount++;
                    if (update.type === 'Feature') featureCount++;
                    else if (update.type === 'Issue') issueCount++;
                    else if (update.type === 'Deprecation') deprecationCount++;
                    else generalCount++; // General or unknown
                });
            });
        }

        statTotalNotes.textContent = totalCount;
        statLastUpdate.textContent = latestDate;
        
        countAll.textContent = totalCount;
        countFeature.textContent = featureCount;
        countIssue.textContent = issueCount;
        countDeprecation.textContent = deprecationCount;
        countGeneral.textContent = generalCount;
    }

    // Filter and Render UI
    function filterAndRender() {
        const filteredNotes = [];
        
        allReleaseNotes.forEach(entry => {
            const matchingUpdates = entry.updates.filter(update => {
                // Filter by type
                if (activeFilter !== 'all' && update.type !== activeFilter) {
                    return false;
                }
                
                // Filter by search query
                if (searchQuery) {
                    const inType = update.type.toLowerCase().includes(searchQuery);
                    const inDesc = update.text_content.toLowerCase().includes(searchQuery);
                    const inDate = entry.date.toLowerCase().includes(searchQuery);
                    return inType || inDesc || inDate;
                }
                
                return true;
            });
            
            if (matchingUpdates.length > 0) {
                filteredNotes.push({
                    ...entry,
                    updates: matchingUpdates
                });
            }
        });

        renderNotes(filteredNotes);
    }

    // Render Release Notes to DOM
    function renderNotes(notes) {
        feedContainer.innerHTML = '';
        
        if (notes.length === 0) {
            setEmptyState(true);
            return;
        }
        
        setEmptyState(false);
        
        notes.forEach(entry => {
            // Create Date Group
            const dateGroup = document.createElement('div');
            dateGroup.className = 'date-group';
            
            // Create Date Header
            const dateHeader = document.createElement('div');
            dateHeader.className = 'date-header';
            
            const dateTitle = document.createElement('div');
            dateTitle.className = 'date-title';
            dateTitle.textContent = entry.date;
            
            const dateLine = document.createElement('div');
            dateLine.className = 'date-line';
            
            dateHeader.appendChild(dateTitle);
            dateHeader.appendChild(dateLine);
            dateGroup.appendChild(dateHeader);
            
            // Create Cards Container
            const cardsContainer = document.createElement('div');
            cardsContainer.className = 'date-cards';
            
            // Create cards for each update
            entry.updates.forEach(update => {
                const card = document.createElement('article');
                card.className = `note-card note-${update.type.toLowerCase()}`;
                
                // Card Header
                const cardHeader = document.createElement('div');
                cardHeader.className = 'card-header';
                
                const badge = document.createElement('span');
                badge.className = `card-badge badge-${update.type.toLowerCase()}`;
                
                // Set custom icon
                let iconClass = 'fa-circle-info';
                if (update.type === 'Feature') iconClass = 'fa-star';
                else if (update.type === 'Issue') iconClass = 'fa-triangle-exclamation';
                else if (update.type === 'Deprecation') iconClass = 'fa-ban';
                
                badge.innerHTML = `<i class="fa-solid ${iconClass}"></i> ${update.type}`;
                
                const alternateLink = document.createElement('a');
                alternateLink.className = 'card-link';
                alternateLink.href = entry.link;
                alternateLink.target = '_blank';
                alternateLink.innerHTML = `<i class="fa-solid fa-arrow-up-right-from-square"></i> Docs`;
                
                cardHeader.appendChild(badge);
                cardHeader.appendChild(alternateLink);
                
                // Card Body
                const cardBody = document.createElement('div');
                cardBody.className = 'card-body';
                cardBody.innerHTML = update.description;
                
                // Card Footer
                const cardFooter = document.createElement('div');
                cardFooter.className = 'card-footer';
                
                const shareBtn = document.createElement('button');
                shareBtn.className = 'btn btn-share';
                shareBtn.innerHTML = `<i class="fa-brands fa-x-twitter"></i> Share`;
                
                // Attach event listener for Tweet composition
                shareBtn.addEventListener('click', () => {
                    openTweetModal(entry.date, update.type, update.text_content, entry.link);
                });
                
                cardFooter.appendChild(shareBtn);
                
                card.appendChild(cardHeader);
                card.appendChild(cardBody);
                card.appendChild(cardFooter);
                
                cardsContainer.appendChild(card);
            });
            
            dateGroup.appendChild(cardsContainer);
            feedContainer.appendChild(dateGroup);
        });
        
        feedContainer.style.display = 'flex';
        feedContainer.style.flexDirection = 'column';
        feedContainer.style.gap = '2rem';
    }

    // Toggle Empty State UI
    function setEmptyState(isEmpty) {
        if (isEmpty) {
            feedContainer.style.display = 'none';
            emptyState.style.display = 'flex';
        } else {
            emptyState.style.display = 'none';
        }
    }

    // Open Tweet Compose Modal
    function openTweetModal(date, type, textContent, docLink) {
        // Clear previous event listener on publish button
        const newPublishBtn = publishTweetBtn.cloneNode(true);
        publishTweetBtn.parentNode.replaceChild(newPublishBtn, publishTweetBtn);
        
        // Format relative time in preview
        tweetTimeBadge.textContent = 'Just now';
        
        // Create custom pre-populated tweet draft
        // E.g., BigQuery Feature (June 15, 2026): Use Gemini Cloud Assist to analyze SQL queries...
        const prefix = `BigQuery ${type} (${date}): `;
        const suffix = ` #GCP #BigQuery\n\nDocs: ${docLink}`;
        
        // Safe character counts
        const maxLen = 280;
        const availableTextLen = maxLen - prefix.length - suffix.length;
        
        let snippet = textContent;
        if (snippet.length > availableTextLen) {
            snippet = snippet.substring(0, availableTextLen - 3) + '...';
        }
        
        const initialTweetText = `${prefix}${snippet}${suffix}`;
        
        tweetTextarea.value = initialTweetText;
        updateCharCount();
        
        tweetModal.style.display = 'flex';
        tweetTextarea.focus();
        
        // Setup publish behavior
        document.getElementById('publish-tweet-btn').addEventListener('click', () => {
            const tweetText = tweetTextarea.value;
            const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetText)}`;
            window.open(twitterUrl, '_blank');
            closeTweetModal();
        });
    }

    // Close Tweet Modal
    function closeTweetModal() {
        tweetModal.style.display = 'none';
    }

    // Update Character Count and Progress Ring
    function updateCharCount() {
        const textLength = tweetTextarea.value.length;
        charCount.textContent = textLength;
        
        // Handle class for counter coloring
        const wrapper = document.querySelector('.char-count-wrapper');
        wrapper.classList.remove('warning', 'danger');
        
        if (textLength >= 260 && textLength <= 280) {
            wrapper.classList.add('warning');
        } else if (textLength > 280) {
            wrapper.classList.add('danger');
        }
        
        // Enable/Disable Post Button
        const postBtn = document.getElementById('publish-tweet-btn');
        if (textLength > 280 || textLength === 0) {
            postBtn.disabled = true;
            postBtn.style.opacity = '0.5';
            postBtn.style.cursor = 'not-allowed';
        } else {
            postBtn.disabled = false;
            postBtn.style.opacity = '1';
            postBtn.style.cursor = 'pointer';
        }
        
        // Update circular indicator
        if (progressCircle) {
            const percentage = Math.min(textLength / 280, 1);
            const offset = circumference - (percentage * circumference);
            progressCircle.style.strokeDashoffset = offset;
            
            // Ring color coding
            if (textLength > 280) {
                progressCircle.style.stroke = '#f43f5e'; // red
            } else if (textLength >= 260) {
                progressCircle.style.stroke = '#eab308'; // yellow
            } else {
                progressCircle.style.stroke = '#1d9bf0'; // blue
            }
        }
    }
});
