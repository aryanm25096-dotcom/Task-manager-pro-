class TaskManager {
    constructor() {
        this.tasks = this.loadTasks();
        this.currentFilter = 'all';
        this.editingTaskId = null;
        this.deleteTaskId = null;
        this.draggedElement = null;
        this.ghostElement = null;
        this.currentDropTarget = null;
        this.touchStartX = 0;
        this.touchStartY = 0;
        this.searchQuery = '';
        this.sortBy = 'created';
        this.suggestedPriority = null;
        this.priorityKeywords = {
            urgent: ['urgent', 'asap', 'critical', 'emergency', 'immediately', 'now', 'crisis'],
            high: ['important', 'high priority', 'crucial', 'vital', 'essential', 'pressing', 'significant'],
            medium: ['soon', 'moderate', 'normal', 'regular', 'standard', 'typical'],
            low: ['minor', 'low priority', 'whenever', 'optional', 'nice to have', 'trivial']
        };
        this.deletedTasksQueue = [];
        this.undoTimeouts = new Map();
        this.selectedTasks = new Set();
        this.bulkActionsVisible = false;
        this.initializeTheme();
        this.initializeElements();
        this.attachEventListeners();
        this.renderTasks();
        this.updateFilterCounts();
    }
    initializeElements() {
        this.newTaskBtn = document.getElementById('newTaskBtn');
        this.themeToggle = document.getElementById('themeToggle');
        this.modalClose = document.getElementById('modalClose');
        this.cancelBtn = document.getElementById('cancelBtn');
        this.deleteModalClose = document.getElementById('deleteModalClose');
        this.cancelDeleteBtn = document.getElementById('cancelDeleteBtn');
        this.confirmDeleteBtn = document.getElementById('confirmDeleteBtn');
        this.taskModal = document.getElementById('taskModal');
        this.deleteModal = document.getElementById('deleteModal');
        this.modalOverlay = document.getElementById('modalOverlay');
        this.deleteModalOverlay = document.getElementById('deleteModalOverlay');
        this.searchInput = document.getElementById('searchInput');
        this.sortSelect = document.getElementById('sortSelect');
        this.taskForm = document.getElementById('taskForm');
        this.modalTitle = document.getElementById('modalTitle');
        this.taskTitle = document.getElementById('taskTitle');
        this.taskDescription = document.getElementById('taskDescription');
        this.taskPriority = document.getElementById('taskPriority');
        this.taskDueDate = document.getElementById('taskDueDate');
        this.submitBtnText = document.getElementById('submitBtnText');
        this.prioritySuggestion = document.getElementById('prioritySuggestion');
        this.suggestionText = this.prioritySuggestion?.querySelector('.suggestion-text');
        this.suggestionApply = this.prioritySuggestion?.querySelector('.suggestion-apply');
        this.suggestionDismiss = this.prioritySuggestion?.querySelector('.suggestion-dismiss');
        this.taskGrid = document.getElementById('taskGrid');
        this.emptyState = document.getElementById('emptyState');
        this.currentFilterTitle = document.getElementById('currentFilter');
        this.taskSummary = document.getElementById('taskSummary');
        this.filterButtons = document.querySelectorAll('.filter-btn');
        this.bulkActions = document.getElementById('bulkActions');
        this.selectAllCheckbox = document.getElementById('selectAllCheckbox');
        this.selectedCount = document.getElementById('selectedCount');
        this.deleteSelectedBtn = document.getElementById('deleteSelectedBtn');
        this.deleteCompletedBtn = document.getElementById('deleteCompletedBtn');
        this.toastContainer = document.getElementById('toastContainer');
    }
    attachEventListeners() {
        this.themeToggle.addEventListener('click', () => this.toggleTheme());
        this.newTaskBtn.addEventListener('click', () => this.openModal());
        this.modalClose.addEventListener('click', () => this.closeModal());
        this.cancelBtn.addEventListener('click', () => this.closeModal());
        this.modalOverlay.addEventListener('click', () => this.closeModal());
        this.deleteModalClose.addEventListener('click', () => this.closeDeleteModal());
        this.cancelDeleteBtn.addEventListener('click', () => this.closeDeleteModal());
        this.deleteModalOverlay.addEventListener('click', () => this.closeDeleteModal());
        this.confirmDeleteBtn.addEventListener('click', () => this.confirmDelete());
        this.taskForm.addEventListener('submit', (e) => this.handleFormSubmit(e));
        this.filterButtons.forEach(btn => {
            btn.addEventListener('click', () => this.handleFilterChange(btn.dataset.filter));
        });
        this.searchInput.addEventListener('input', (e) => this.handleSearch(e.target.value));
        this.sortSelect.addEventListener('change', (e) => this.handleSort(e.target.value));
        document.addEventListener('keydown', (e) => this.handleKeyboard(e));
        this.suggestionApply?.addEventListener('click', () => this.applySuggestedPriority());
        this.suggestionDismiss?.addEventListener('click', () => this.dismissPrioritySuggestion());
        this.taskTitle.addEventListener('input', () => this.detectPriority());
        this.taskDescription.addEventListener('input', () => this.detectPriority());
        const dueDateInput = document.getElementById('taskDueDate');
        const today = new Date().toISOString().split('T')[0];
        dueDateInput.setAttribute('min', today);
        this.selectAllCheckbox?.addEventListener('change', () => this.toggleSelectAll());
        this.deleteSelectedBtn?.addEventListener('click', () => this.confirmDeleteSelected());
        this.deleteCompletedBtn?.addEventListener('click', () => this.confirmDeleteCompleted());
    }
    loadTasks() {
        const tasks = localStorage.getItem('taskManagerPro_tasks');
        return tasks ? JSON.parse(tasks) : [];
    }
    saveTasks() {
        localStorage.setItem('taskManagerPro_tasks', JSON.stringify(this.tasks));
    }
    initializeTheme() {
        const savedTheme = localStorage.getItem('taskManagerPro_theme') || 'light';
        document.documentElement.setAttribute('data-theme', savedTheme);
    }
    toggleTheme() {
        const currentTheme = document.documentElement.getAttribute('data-theme') || 'light';
        const newTheme = currentTheme === 'light' ? 'dark' : 'light';
        document.documentElement.setAttribute('data-theme', newTheme);
        localStorage.setItem('taskManagerPro_theme', newTheme);
    }
    createTask(taskData) {
        const task = {
            id: Date.now().toString(),
            title: taskData.title,
            description: taskData.description || '',
            priority: taskData.priority,
            dueDate: taskData.dueDate || null,
            category: taskData.category || '',
            completed: false,
            createdAt: new Date().toISOString(),
            order: this.tasks.length
        };
        this.tasks.push(task);
        this.saveTasks();
        this.renderTasks();
        this.updateFilterCounts();
    }
    updateTask(id, taskData) {
        const taskIndex = this.tasks.findIndex(t => t.id === id);
        if (taskIndex !== -1) {
            this.tasks[taskIndex] = {
                ...this.tasks[taskIndex],
                title: taskData.title,
                description: taskData.description || '',
                priority: taskData.priority,
                dueDate: taskData.dueDate || null,
                category: taskData.category || ''
            };
            this.saveTasks();
            this.renderTasks();
            this.updateFilterCounts();
        }
    }
    deleteTask(id) {
        const task = this.tasks.find(t => t.id === id);
        if (!task) {
            return;
        }
        this.deletedTasksQueue.push(task);
        this.tasks = this.tasks.filter(t => t.id !== id);
        this.saveTasks();
        this.renderTasks();
        this.updateFilterCounts();
        this.updateBulkActionsVisibility();
        this.showUndoToast(task);
        const timeoutId = setTimeout(() => this.permanentlyDeleteTask(id), 5000);
        this.undoTimeouts.set(id, timeoutId);
    }
    permanentlyDeleteTask(id) {
        this.deletedTasksQueue = this.deletedTasksQueue.filter(t => String(t.id) !== String(id));
        this.undoTimeouts.delete(id);
    }
    undoDelete(taskId) {
        const task = this.deletedTasksQueue.find(t => String(t.id) === String(taskId));
        if (!task) {
            return;
        }
        const timeoutId = this.undoTimeouts.get(taskId);
        if (timeoutId) {
            clearTimeout(timeoutId);
            this.undoTimeouts.delete(taskId);
        }
        this.tasks.push(task);
        this.deletedTasksQueue = this.deletedTasksQueue.filter(t => t.id !== taskId);
        this.saveTasks();
        this.renderTasks();
        this.updateFilterCounts();
        this.updateBulkActionsVisibility();
        this.showToast('success', 'Task Restored', 'Your task has been restored successfully.');
    }
    toggleTaskComplete(id) {
        const task = this.tasks.find(t => t.id === id);
        if (task) {
            task.completed = !task.completed;
            this.saveTasks();
            this.renderTasks();
            this.updateFilterCounts();
            this.updateBulkActionsVisibility();
            const message = task.completed ? 'Task completed! 🎉' : 'Task marked as incomplete';
            this.showToast('success', 'Success', message);
        }
    }
    reorderTasks(draggedId, targetId) {
        const draggedIndex = this.tasks.findIndex(t => t.id === draggedId);
        const targetIndex = this.tasks.findIndex(t => t.id === targetId);
        if (draggedIndex !== -1 && targetIndex !== -1) {
            const [draggedTask] = this.tasks.splice(draggedIndex, 1);
            this.tasks.splice(targetIndex, 0, draggedTask);
            this.tasks.forEach((task, index) => {
                task.order = index;
            });
            this.saveTasks();
            this.renderTasks();
        }
    }
    handleSearch(query) {
        this.searchQuery = query.toLowerCase().trim();
        this.renderTasks();
    }
    handleSort(sortBy) {
        this.sortBy = sortBy;
        this.renderTasks();
    }
    sortTasks(tasks) {
        const sorted = [...tasks];
        switch (this.sortBy) {
            case 'priority':
                const priorityOrder = { urgent: 0, high: 1, medium: 2, low: 3 };
                return sorted.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);
            case 'dueDate':
                return sorted.sort((a, b) => {
                    if (!a.dueDate && !b.dueDate) return 0;
                    if (!a.dueDate) return 1;
                    if (!b.dueDate) return -1;
                    return new Date(a.dueDate) - new Date(b.dueDate);
                });
            case 'title':
                return sorted.sort((a, b) => a.title.localeCompare(b.title));
            case 'created':
            default:
                return sorted.sort((a, b) => a.order - b.order);
        }
    }
    detectPriority() {
        const title = this.taskTitle.value.toLowerCase();
        const description = this.taskDescription.value.toLowerCase();
        const combinedText = `${title} ${description}`;
        for (const [priority, keywords] of Object.entries(this.priorityKeywords)) {
            for (const keyword of keywords) {
                if (combinedText.includes(keyword)) {
                    if (this.taskPriority.value !== priority) {
                        this.showPrioritySuggestion(priority, keyword);
                        return;
                    }
                }
            }
        }
        this.dismissPrioritySuggestion();
    }
    showPrioritySuggestion(priority, keyword) {
        this.suggestedPriority = priority;
        const priorityLabels = {
            urgent: 'Urgent',
            high: 'High',
            medium: 'Medium',
            low: 'Low'
        };
        const explanations = {
            urgent: `Detected "${keyword}" - suggests immediate attention`,
            high: `Detected "${keyword}" - suggests high importance`,
            medium: `Detected "${keyword}" - suggests moderate priority`,
            low: `Detected "${keyword}" - suggests lower priority`
        };
        this.suggestionText.textContent = `${priorityLabels[priority]} priority? ${explanations[priority]}`;
        this.prioritySuggestion.classList.remove('hidden');
    }
    applySuggestedPriority() {
        if (this.suggestedPriority) {
            this.taskPriority.value = this.suggestedPriority;
            this.taskPriority.dispatchEvent(new Event('change', { bubbles: true }));
            this.dismissPrioritySuggestion();
        }
    }
    dismissPrioritySuggestion() {
        this.prioritySuggestion.classList.add('hidden');
        this.suggestedPriority = null;
    }
    getFilteredTasks() {
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const weekFromNow = new Date(today);
        weekFromNow.setDate(weekFromNow.getDate() + 7);
        let filtered;
        switch (this.currentFilter) {
            case 'today':
                filtered = this.tasks.filter(task => {
                    if (!task.dueDate) return false;
                    const dueDate = new Date(task.dueDate);
                    return dueDate.toDateString() === today.toDateString();
                });
                break;
            case 'week':
                filtered = this.tasks.filter(task => {
                    if (!task.dueDate) return false;
                    const dueDate = new Date(task.dueDate);
                    return dueDate >= today && dueDate <= weekFromNow;
                });
                break;
            case 'priority':
                filtered = this.tasks.filter(task =>
                    task.priority === 'high' || task.priority === 'urgent'
                );
                break;
            case 'completed':
                filtered = this.tasks.filter(task => task.completed);
                break;
            case 'all':
            default:
                filtered = this.tasks;
        }
        if (this.searchQuery) {
            filtered = filtered.filter(task =>
                task.title.toLowerCase().includes(this.searchQuery) ||
                task.description.toLowerCase().includes(this.searchQuery) ||
                task.category.toLowerCase().includes(this.searchQuery)
            );
        }
        return this.sortTasks(filtered);
    }
    handleFilterChange(filter) {
        this.currentFilter = filter;
        this.filterButtons.forEach(btn => {
            const isActive = btn.dataset.filter === filter;
            btn.classList.toggle('active', isActive);
            btn.setAttribute('aria-pressed', isActive);
        });
        const filterTitles = {
            all: 'All Tasks',
            today: 'Today',
            week: 'This Week',
            priority: 'High Priority',
            completed: 'Completed'
        };
        this.currentFilterTitle.textContent = filterTitles[filter];
        this.renderTasks();
    }
    updateFilterCounts() {
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const weekFromNow = new Date(today);
        weekFromNow.setDate(weekFromNow.getDate() + 7);
        const counts = {
            all: this.tasks.length,
            today: this.tasks.filter(t => {
                if (!t.dueDate) return false;
                const dueDate = new Date(t.dueDate);
                return dueDate.toDateString() === today.toDateString();
            }).length,
            week: this.tasks.filter(t => {
                if (!t.dueDate) return false;
                const dueDate = new Date(t.dueDate);
                return dueDate >= today && dueDate <= weekFromNow;
            }).length,
            priority: this.tasks.filter(t => t.priority === 'high' || t.priority === 'urgent').length,
            completed: this.tasks.filter(t => t.completed).length
        };
        Object.keys(counts).forEach(key => {
            const countElement = document.getElementById(`count-${key}`);
            if (countElement) {
                countElement.textContent = counts[key];
            }
        });
    }
    renderTasks() {
        const filteredTasks = this.getFilteredTasks();
        this.taskGrid.classList.add('filtering');
        setTimeout(() => this.taskGrid.classList.remove('filtering'), 200);
        if (filteredTasks.length === 0) {
            this.taskGrid.style.display = 'none';
            this.emptyState.classList.add('show');
            const emptyMessage = this.searchQuery
                ? `No tasks found for "${this.searchQuery}"`
                : 'No tasks match this filter.';
            this.taskSummary.textContent = emptyMessage;
        } else {
            this.taskGrid.style.display = 'grid';
            this.emptyState.classList.remove('show');
            const searchInfo = this.searchQuery ? ` matching "${this.searchQuery}"` : '';
            this.taskSummary.textContent = `${filteredTasks.length} task${filteredTasks.length !== 1 ? 's' : ''} found${searchInfo}`;
        }
        this.taskGrid.innerHTML = filteredTasks.map(task => this.createTaskCard(task)).join('');
        this.attachTaskEventListeners();
    }
    createTaskCard(task) {
        const priorityLabels = {
            low: 'Low',
            medium: 'Medium',
            high: 'High',
            urgent: 'Urgent'
        };
        const formattedDueDate = task.dueDate
            ? new Date(task.dueDate).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric'
            })
            : null;
        const createdDate = new Date(task.createdAt).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric'
        });
        const isSelected = this.selectedTasks.has(task.id);
        return `
            <div class="task-card priority-${task.priority} ${task.completed ? 'completed' : ''} ${isSelected ? 'selected' : ''}" 
                 data-task-id="${task.id}"
                 draggable="true"
                 role="listitem">
                <div class="task-header">
                    <input type="checkbox" 
                           class="task-selection-checkbox" 
                           data-task-id="${task.id}"
                           ${isSelected ? 'checked' : ''}
                           aria-label="Select task">
                    <div class="task-checkbox ${task.completed ? 'checked' : ''}" 
                         data-task-id="${task.id}"
                         role="checkbox"
                         aria-checked="${task.completed}"
                         tabindex="0"></div>
                    <div class="task-content">
                        <h3 class="task-title">${this.escapeHtml(task.title)}</h3>
                        ${task.description ? `<p class="task-description">${this.escapeHtml(task.description)}</p>` : ''}
                        <div class="task-meta">
                            <span class="task-badge priority-badge ${task.priority}">
                                ${priorityLabels[task.priority]}
                            </span>
                            ${task.category ? `<span class="task-badge">${this.escapeHtml(task.category)}</span>` : ''}
                            ${formattedDueDate ? `<span class="task-badge">📅 ${formattedDueDate}</span>` : ''}
                        </div>
                    </div>
                </div>
                <div class="task-footer">
                    <span class="task-date">Created ${createdDate}</span>
                    <div class="task-actions">
                        <span class="drag-handle" title="Drag to reorder">⋮⋮</span>
                        <button class="task-action-btn edit" 
                                data-task-id="${task.id}"
                                aria-label="Edit task"
                                title="Edit">✏️</button>
                        <button class="task-action-btn delete" 
                                data-task-id="${task.id}"
                                aria-label="Delete task"
                                title="Delete">🗑️</button>
                    </div>
                </div>
            </div>
        `;
    }
    attachTaskEventListeners() {
        document.querySelectorAll('.task-selection-checkbox').forEach(checkbox => {
            checkbox.addEventListener('click', (e) => {
                e.stopPropagation();
                this.toggleTaskSelection(checkbox.dataset.taskId);
            });
        });
        document.querySelectorAll('.task-checkbox').forEach(checkbox => {
            checkbox.addEventListener('click', (e) => {
                e.stopPropagation();
                this.toggleTaskComplete(checkbox.dataset.taskId);
            });
            checkbox.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    this.toggleTaskComplete(checkbox.dataset.taskId);
                }
            });
        });
        document.querySelectorAll('.task-action-btn.edit').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.openEditModal(btn.dataset.taskId);
            });
        });
        document.querySelectorAll('.task-action-btn.delete').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.openDeleteModal(btn.dataset.taskId);
            });
        });
        document.querySelectorAll('.task-card').forEach(card => {
            card.addEventListener('dragstart', (e) => this.handleDragStart(e));
            card.addEventListener('dragend', (e) => this.handleDragEnd(e));
            card.addEventListener('dragover', (e) => this.handleDragOver(e));
            card.addEventListener('drop', (e) => this.handleDrop(e));
            card.addEventListener('touchstart', (e) => this.handleTouchStart(e), { passive: false });
            card.addEventListener('touchmove', (e) => this.handleTouchMove(e), { passive: false });
            card.addEventListener('touchend', (e) => this.handleTouchEnd(e), { passive: false });
        });
    }
    openModal() {
        this.editingTaskId = null;
        this.modalTitle.textContent = 'Create New Task';
        this.submitBtnText.textContent = 'Save Task';
        this.taskForm.reset();
        this.dismissPrioritySuggestion();
        this.taskModal.classList.add('show');
        document.getElementById('taskTitle').focus();
    }
    openEditModal(taskId) {
        const task = this.tasks.find(t => t.id === taskId);
        if (!task) return;
        this.editingTaskId = taskId;
        this.modalTitle.textContent = 'Edit Task';
        this.submitBtnText.textContent = 'Update Task';
        document.getElementById('taskTitle').value = task.title;
        document.getElementById('taskDescription').value = task.description;
        document.getElementById('taskPriority').value = task.priority;
        document.getElementById('taskDueDate').value = task.dueDate || '';
        document.getElementById('taskCategory').value = task.category;
        this.taskModal.classList.add('show');
        document.getElementById('taskTitle').focus();
    }
    closeModal() {
        this.taskModal.classList.remove('show');
        this.taskForm.reset();
        this.dismissPrioritySuggestion();
        this.editingTaskId = null;
    }
    openDeleteModal(taskId) {
        this.deleteTaskId = taskId;
        this.deleteModal.classList.add('show');
    }
    closeDeleteModal() {
        this.deleteModal.classList.remove('show');
        this.deleteTaskId = null;
    }
    confirmDelete() {
        if (this.deleteTaskId) {
            this.deleteTask(this.deleteTaskId);
            this.closeDeleteModal();
        }
    }
    handleFormSubmit(e) {
        e.preventDefault();
        const formData = new FormData(this.taskForm);
        const taskData = {
            title: formData.get('title').trim(),
            description: formData.get('description').trim(),
            priority: formData.get('priority'),
            dueDate: formData.get('dueDate'),
            category: formData.get('category').trim()
        };
        if (!taskData.title) {
            this.showToast('error', 'Validation Error', 'Please enter a task title.');
            return;
        }
        if (this.editingTaskId) {
            this.updateTask(this.editingTaskId, taskData);
            this.showToast('success', 'Task Updated', 'Your task has been updated successfully.');
        } else {
            this.createTask(taskData);
            this.showToast('success', 'Task Created', 'Your new task has been created successfully.');
        }
        this.closeModal();
    }
    handleDragStart(e) {
        this.draggedElement = e.currentTarget;
        e.currentTarget.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/html', e.currentTarget.innerHTML);
        this.createGhostPreview(e.currentTarget);
        const img = new Image();
        img.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
        e.dataTransfer.setDragImage(img, 0, 0);
    }
    handleDragEnd(e) {
        e.currentTarget.classList.remove('dragging');
        this.removeGhostPreview();
        this.removeAllDropZoneHighlights();
        this.draggedElement = null;
    }
    handleDragOver(e) {
        if (e.preventDefault) {
            e.preventDefault();
        }
        e.dataTransfer.dropEffect = 'move';
        const target = e.currentTarget;
        if (target !== this.draggedElement && target.classList.contains('task-card')) {
            this.removeAllDropZoneHighlights();
            target.classList.add('drag-over');
        }
        this.updateGhostPosition(e.clientX, e.clientY);
        return false;
    }
    handleDrop(e) {
        if (e.stopPropagation) {
            e.stopPropagation();
        }
        if (e.preventDefault) {
            e.preventDefault();
        }
        const target = e.currentTarget;
        target.classList.remove('drag-over');
        if (this.draggedElement !== target) {
            const draggedId = this.draggedElement.dataset.taskId;
            const targetId = target.dataset.taskId;
            target.classList.add('drop-bounce');
            setTimeout(() => target.classList.remove('drop-bounce'), 500);
            this.reorderTasks(draggedId, targetId);
        }
        return false;
    }
    createGhostPreview(element) {
        this.removeGhostPreview();
        const ghost = element.cloneNode(true);
        ghost.classList.add('task-card-ghost');
        ghost.classList.remove('dragging');
        ghost.style.width = element.offsetWidth + 'px';
        ghost.style.position = 'fixed';
        ghost.style.pointerEvents = 'none';
        ghost.style.zIndex = '9999';
        document.body.appendChild(ghost);
        this.ghostElement = ghost;
    }
    updateGhostPosition(x, y) {
        if (this.ghostElement) {
            this.ghostElement.style.left = (x + 10) + 'px';
            this.ghostElement.style.top = (y + 10) + 'px';
        }
    }
    removeGhostPreview() {
        if (this.ghostElement) {
            this.ghostElement.remove();
            this.ghostElement = null;
        }
    }
    removeAllDropZoneHighlights() {
        document.querySelectorAll('.task-card.drag-over').forEach(card => {
            card.classList.remove('drag-over');
        });
    }
    handleTouchStart(e) {
        const handle = e.target.closest('.drag-handle');
        if (!handle) return;
        e.preventDefault();
        const card = e.target.closest('.task-card');
        this.draggedElement = card;
        this.touchStartY = e.touches[0].clientY;
        this.touchStartX = e.touches[0].clientX;
        card.classList.add('dragging');
        this.createGhostPreview(card);
        this.updateGhostPosition(e.touches[0].clientX, e.touches[0].clientY);
    }
    handleTouchMove(e) {
        if (!this.draggedElement) return;
        e.preventDefault();
        const touch = e.touches[0];
        this.updateGhostPosition(touch.clientX, touch.clientY);
        this.ghostElement.style.display = 'none';
        const elementBelow = document.elementFromPoint(touch.clientX, touch.clientY);
        this.ghostElement.style.display = 'block';
        const droppableBelow = elementBelow?.closest('.task-card');
        this.removeAllDropZoneHighlights();
        if (droppableBelow && droppableBelow !== this.draggedElement) {
            droppableBelow.classList.add('drag-over');
            this.currentDropTarget = droppableBelow;
        } else {
            this.currentDropTarget = null;
        }
    }
    handleTouchEnd(e) {
        if (!this.draggedElement) return;
        e.preventDefault();
        if (this.currentDropTarget && this.currentDropTarget !== this.draggedElement) {
            const draggedId = this.draggedElement.dataset.taskId;
            const targetId = this.currentDropTarget.dataset.taskId;
            this.currentDropTarget.classList.add('drop-bounce');
            setTimeout(() => {
                if (this.currentDropTarget) {
                    this.currentDropTarget.classList.remove('drop-bounce');
                }
            }, 500);
            this.reorderTasks(draggedId, targetId);
        }
        this.draggedElement.classList.remove('dragging');
        this.removeGhostPreview();
        this.removeAllDropZoneHighlights();
        this.draggedElement = null;
        this.currentDropTarget = null;
    }
    handleKeyboard(e) {
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
            if (e.key === 'Escape') {
                if (this.taskModal.classList.contains('show')) {
                    this.closeModal();
                }
                if (this.deleteModal.classList.contains('show')) {
                    this.closeDeleteModal();
                }
            }
            return;
        }
        if (e.key === 'Escape') {
            if (this.taskModal.classList.contains('show')) {
                this.closeModal();
            }
            if (this.deleteModal.classList.contains('show')) {
                this.closeDeleteModal();
            }
        }
        if (e.key === 'n' || e.key === 'N') {
            e.preventDefault();
            this.openModal();
        }
        if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
            e.preventDefault();
            this.openModal();
        }
    }
    toggleSelectAll() {
        const filteredTasks = this.getFilteredTasks();
        if (this.selectAllCheckbox.checked) {
            filteredTasks.forEach(task => this.selectedTasks.add(task.id));
        } else {
            this.selectedTasks.clear();
        }
        this.renderTasks();
        this.updateBulkActionsVisibility();
    }
    toggleTaskSelection(taskId) {
        if (this.selectedTasks.has(taskId)) {
            this.selectedTasks.delete(taskId);
        } else {
            this.selectedTasks.add(taskId);
        }
        this.renderTasks();
        this.updateBulkActionsVisibility();
    }
    updateBulkActionsVisibility() {
        const hasCompletedTasks = this.tasks.some(t => t.completed);
        const hasSelectedTasks = this.selectedTasks.size > 0;
        if (hasCompletedTasks || hasSelectedTasks) {
            this.bulkActions.style.display = 'flex';
            this.bulkActionsVisible = true;
        } else {
            this.bulkActions.style.display = 'none';
            this.bulkActionsVisible = false;
        }
        this.selectedCount.textContent = `${this.selectedTasks.size} selected`;
        const filteredTasks = this.getFilteredTasks();
        const allSelected = filteredTasks.length > 0 &&
            filteredTasks.every(task => this.selectedTasks.has(task.id));
        this.selectAllCheckbox.checked = allSelected;
    }
    confirmDeleteSelected() {
        if (this.selectedTasks.size === 0) {
            this.showToast('warning', 'No Selection', 'Please select tasks to delete.');
            return;
        }
        const count = this.selectedTasks.size;
        if (confirm(`Are you sure you want to delete ${count} selected task${count > 1 ? 's' : ''}?`)) {
            this.deleteSelectedTasks();
        }
    }
    deleteSelectedTasks() {
        const selectedIds = Array.from(this.selectedTasks);
        selectedIds.forEach(id => {
            const task = this.tasks.find(t => t.id === id);
            if (task) {
                this.deleteTask(id);
            }
        });
        this.selectedTasks.clear();
        this.showToast('success', 'Tasks Deleted', `${selectedIds.length} task${selectedIds.length > 1 ? 's' : ''} deleted successfully.`);
    }
    confirmDeleteCompleted() {
        const completedTasks = this.tasks.filter(t => t.completed);
        if (completedTasks.length === 0) {
            this.showToast('info', 'No Completed Tasks', 'There are no completed tasks to delete.');
            return;
        }
        if (confirm(`Are you sure you want to delete ${completedTasks.length} completed task${completedTasks.length > 1 ? 's' : ''}?`)) {
            this.deleteCompletedTasks();
        }
    }
    deleteCompletedTasks() {
        const completedTasks = this.tasks.filter(t => t.completed);
        completedTasks.forEach(task => {
            this.deleteTask(task.id);
        });
        this.showToast('success', 'Completed Tasks Deleted', `${completedTasks.length} completed task${completedTasks.length > 1 ? 's' : ''} deleted.`);
    }
    showToast(type, title, message, actions = null) {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        const icons = {
            success: '✓',
            error: '✕',
            warning: '⚠',
            info: 'ℹ'
        };
        let actionsHTML = '';
        if (actions) {
            actionsHTML = `
                <div class="toast-actions">
                    ${actions.map(action => `
                        <button class="toast-btn toast-btn-${action.type}" data-action="${action.id}">
                            ${action.label}
                        </button>
                    `).join('')}
                </div>
            `;
        }
        toast.innerHTML = `
            <div class="toast-icon">${icons[type] || 'ℹ'}</div>
            <div class="toast-content">
                <div class="toast-title">${title}</div>
                <div class="toast-message">${message}</div>
            </div>
            ${actionsHTML}
            <button class="toast-close" aria-label="Close notification">×</button>
        `;
        this.toastContainer.appendChild(toast);
        if (actions) {
            actions.forEach(action => {
                const btn = toast.querySelector(`[data-action="${action.id}"]`);
                console.log('Setting up action button:', action.id, 'button found:', !!btn);
                if (btn) {
                    btn.addEventListener('click', (e) => {
                        console.log('Action button clicked:', action.id);
                        e.preventDefault();
                        e.stopPropagation();
                        action.callback();
                        this.removeToast(toast);
                    });
                }
            });
        }
        const closeBtn = toast.querySelector('.toast-close');
        closeBtn.addEventListener('click', () => this.removeToast(toast));
        if (!actions) {
            setTimeout(() => this.removeToast(toast), 5000);
        }
        return toast;
    }
    showUndoToast(task) {
        this.showToast(
            'info',
            'Task Deleted',
            `"${this.escapeHtml(task.title)}" has been deleted.`,
            [
                {
                    id: 'undo',
                    type: 'primary',
                    label: 'Undo',
                    callback: () => this.undoDelete(task.id)
                }
            ]
        );
    }
    removeToast(toast) {
        toast.style.animation = 'slideOutRight 0.3s ease-out';
        setTimeout(() => {
            toast.remove();
        }, 300);
    }
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}
document.addEventListener('DOMContentLoaded', () => {
    new TaskManager();
});
